---
name: collector-queries
description: 经过验证的 Better Stack Collector 数据源（source 工具中 Platform 为“Collector”）指标查询集——涵盖每主机 node_* 指标、每容器与每服务 container_resources_*、按目标统计的请求与错误、TCP 健康度，以及主机均值会掩盖的容器级饱和度排查。当数据源平台为 Collector 时，在 metrics-query 之后加载，用于健康检查、资源分析及服务仪表板构建。
---

# Collector 数据源：已验证查询集

摘自 Hosts 与 Services 仪表板模板；以下每一条指标和标签均已在实时 Collector 数据源上验证通过。查询沿用 `metrics-query` 中描述的 `{{source}}`、`{{time}}`、`{{start_time}}`、`{{end_time}}` 占位符。

## Collector 上报的指标

- 每条基础设施指标都带有 `_host`、`_service`、`_container`；其中 `_container` 为可读的容器名称（在 Kubernetes 上格式为 `namespace/pod/container`）。请优先选用这些 `container_*` 和 `node_*` 指标族，而非 OTel 的 `container.*`（带点号、源自 docker-stats）指标族，后者的标签属于资源属性。
- 每主机（node exporter）：`node_cpu_seconds_total`（`mode`, `cpu`）、`node_memory_*_bytes`、`node_load1/5/15`、`node_disk_*`（`device`）、`node_filesystem_*`（`mountpoint`, `fstype`）、`node_network_*`（`device`）、`node_pressure_{cpu,io,memory}_{waiting,stalled}_seconds_total`、`node_vmstat_oom_kill`、`node_procs_{running,blocked}`、`node_netstat_Tcp*`。
- 每容器：`container_resources_cpu_usage_seconds_total`、`_cpu_limit_cores`、`_cpu_throttled_seconds_total`、`_cpu_delay_seconds_total`、`_memory_rss_bytes`、`_memory_cache_bytes`、`_memory_limit_bytes`、`_{cpu,memory,io}_pressure_waiting_seconds_total`（`kind` 为 `some` 或 `full`，需筛选其一）、`_disk_{used,size}_bytes`（`mount_point`, `device`）、`container_oom_kills_total`、`container_restarts_total`。
- 每容器与对端（`actual_destination` 为 ip:port）：`container_net_tcp_active_connections`、`_successful_connects_total`、`_failed_connects_total`（`destination`）、`_retransmits_total`、`_bytes_{sent,received}_total`；请求类指标 `container_{http,postgres,redis,kafka,zookeeper,...}_{requests,queries}_total`（`status`）及对应的 `_duration_seconds_total` 直方图；`container_dns_requests_total`（`domain`, `status`）。
- 映射关系指标：`container_net_tcp_listen_info`（将 `listen_addr` 映射到 `_container` 和 `_service`）、`ip_to_fqdn`（将 `ip` 映射到 `fqdn`）。在排查依赖关系和 RED 指标问题时，可通过关联这些映射为对端命名（参见“按目标统计请求与错误”）。
- 基于 Span 派生的 `duration` 指标，包含 `service`、`kind`、`root`、`error`、`http_status`、`span_name` 标签：用于从指标平面观察已埋点应用的错误率与延迟。

## 主机

每主机 CPU 繁忙率（先按 mode 求速率，再用 1 减去 idle 占比）：

```sql
WITH per_mode AS (
  SELECT {{time}} AS time, label('_host') AS host, label('mode') AS mode, avgMerge(rate_avg) AS v
  FROM {{source}}
  WHERE {{time}} BETWEEN {{start_time}} AND {{end_time}} AND name = 'node_cpu_seconds_total'
  GROUP BY time, host, mode
)
SELECT time, host AS series, 1 - sumIf(v, mode = 'idle') / nullIf(sum(v), 0) AS "CPU busy"
FROM per_mode GROUP BY time, host ORDER BY time
```

可增加 `sumIf(v, mode = 'iowait') / sum(v)` 与 `mode = 'system'` 以查看 IO 等待和内核态占比。

内存（`unit: B_iec`，或搭配 `percent` 计算比率）：

```sql
SELECT {{time}} AS time,
  avgMergeIf(value_avg, name = 'node_memory_MemTotal_bytes') - avgMergeIf(value_avg, name = 'node_memory_MemAvailable_bytes') AS "Used",
  avgMergeIf(value_avg, name = 'node_memory_MemAvailable_bytes') AS "Available"
FROM {{source}}
WHERE {{time}} BETWEEN {{start_time}} AND {{end_time}}
  AND name IN ('node_memory_MemTotal_bytes', 'node_memory_MemAvailable_bytes')
GROUP BY time ORDER BY time
```

交换分区（Swap）：`node_memory_SwapTotal_bytes`、`node_memory_SwapFree_bytes`；总量为零意味着在内存压力与 OOM killer 之间没有任何缓冲。

单核负载：`avgMergeIf(value_avg, name = 'node_load1') / uniqExactIf(label('cpu'), name = 'node_cpu_seconds_total')`，且 WHERE 中需同时包含两个指标名。

压力指标（PSI）——区分“触及上限”与“确实受阻”的关键信号：分别对 `node_pressure_memory_stalled_seconds_total`、`node_pressure_io_stalled_seconds_total`、`node_pressure_cpu_waiting_seconds_total` 计算 `avgMergeIf(rate_avg, name = ...)` 并输出为命名列；0.5 表示有一半的挂钟时间处于停滞状态。

磁盘：利用率为按 `label('device')` 统计的 `node_disk_io_time_seconds_total` 的 `avgMerge(rate_avg)`（0-1）；单次操作等待时间为 `node_disk_{read,write}_time_seconds_total` 速率除以 `node_disk_{reads,writes}_completed_total` 速率；可用空间为按 `label('mountpoint')` 统计的 `node_filesystem_avail_bytes`（需排除 `label('fstype') != 'rootfs'`）。

每主机网络：内层按 `label('device')` 计算 `node_network_receive_bytes_total` 和 `node_network_transmit_bytes_total` 的 `avgMerge(rate_avg)`，外层按主机求和（`unit: B_si/s`）。

时间窗口内的 OOM kill 与重启次数（计数器增量；若发生重启归零会偏低）：对每主机的 `node_vmstat_oom_kill` 或每 `label('_container')` 的 `container_oom_kills_total`、`container_restarts_total` 计算 `maxMerge(value_max) - minMerge(value_min)`。

进程：将 `node_procs_blocked` 与 `node_procs_running` 的 `avgMerge(value_avg)` 对比；处于 blocked 状态的进程正在等待 IO。

## 容器与服务

主机平均值会掩盖单容器饱和度：一台整体 CPU 仅 35% 的主机上，完全可能有容器被死死卡在 cgroup 限额处。针对 Collector 数据源，务必执行这一轮检查。

每容器 CPU（核数及限额占比）：

```sql
SELECT {{time}} AS time, label('_container') AS series,
  avgMergeIf(rate_avg, name = 'container_resources_cpu_usage_seconds_total') AS "Cores",
  avgMergeIf(rate_avg, name = 'container_resources_cpu_usage_seconds_total')
    / nullIf(avgMergeIf(value_avg, name = 'container_resources_cpu_limit_cores'), 0) AS "Of limit"
FROM {{source}}
WHERE {{time}} BETWEEN {{start_time}} AND {{end_time}}
  AND name IN ('container_resources_cpu_usage_seconds_total', 'container_resources_cpu_limit_cores')
GROUP BY time, series ORDER BY time
```

内存查询结构相同：用 `container_resources_memory_rss_bytes`（如需总占用再加上 `_memory_cache_bytes`）除以 `container_resources_memory_limit_bytes`。节流与调度延迟：计算 `container_resources_cpu_throttled_seconds_total` 和 `_cpu_delay_seconds_total` 的 `avgMerge(rate_avg)`（单位为每秒秒数）；持续节流说明容器正处于算力饥饿。压力：按容器查询 `container_resources_memory_pressure_waiting_seconds_total` 且过滤 `label('kind') = 'full'`（`some` 统计任意任务停滞，`full` 统计全部任务停滞；直接合并不加筛选会混杂两者）。未配置限额的容器，其 `"Of limit"` 为 NULL。

无时间列的排行榜：对 RSS 指标使用 `GROUP BY label('_container') ORDER BY avgMerge(value_avg) DESC LIMIT 15`，CPU 则改用 `rate_avg`。

按服务统计：在两层查询的外层按 `label('_service')` 对各容器值求和（参见 `metrics-query` 中的 Top N 结构）；服务占主机 CPU 的比例为求和后的核数除以 `node_cpu_seconds_total` 中的 `uniqExact(label('cpu'))`。

切勿将多个容器的 RSS 直接相加并与主机内存对比：cgroup 统计会把共享页缓存计入每个容器，直接求和会超过主机实际内存。

## 按目标统计请求与错误

请求指标记录在客户端侧，以 `actual_destination` 为键。请先按序列聚合再求和；直接跨序列执行 `avgMerge` 得到的是单序列均值，而非总量：

```sql
WITH per_series AS (
  SELECT {{time}} AS time, label('actual_destination') AS dest, label('status') AS status, series_id,
         avgMerge(rate_avg) AS rps
  FROM {{source}}
  WHERE {{time}} BETWEEN {{start_time}} AND {{end_time}}
    AND (name LIKE 'container_%_requests_total' OR name LIKE 'container_%_queries_total')
    AND label('actual_destination') != ''
  GROUP BY time, dest, status, series_id
)
SELECT time, dest AS series, sum(rps) AS "Requests/s",
  coalesce(sumIf(rps, status IN ('4xx', '5xx', 'failed') OR (startsWith(status, 'grpc:') AND status != 'grpc:OK')), 0)
    / nullIf(sum(rps), 0) AS "Error rate"
FROM per_series GROUP BY time, dest ORDER BY time
```

要为目标命名，可将 `dest` 关联到 `container_net_tcp_listen_info` 的 `label('listen_addr')`（获取 `_container` 和 `_service`），或将其 IP 部分关联到 `ip_to_fqdn`；由于多个容器可能共享同一监听地址，请将速率在它们之间分摊。延迟：每次针对单一协议的 `container_<protocol>_requests_duration_seconds_total` 使用 `histogramQuantile(0.95)`。

## TCP

按容器与目标统计 `avgMerge(rate_avg)`：`container_net_tcp_successful_connects_total`；`container_net_tcp_failed_connects_total`（升高表示对端不可达或拒绝连接）；`container_net_tcp_retransmits_total`（升高表示丢包或拥塞）。活跃连接数取 `container_net_tcp_active_connections` 的 `avgMerge(value_avg)`。按 `label('_container')` 和 `label('actual_destination')` 分组。主机级指标：`node_netstat_TcpExt_ListenOverflows`、`node_netstat_TcpExt_ListenDrops`、`node_netstat_Tcp_RetransSegs` 的速率。

## 解读指标数值

系统运转正常的标志：CPU 持续繁忙率低于约 70%、单核负载低于 1、没有任何容器在节流或压力非零的同时超过其 CPU 或内存限额的约 90%、内存停滞率接近 0、OOM kill 和重启次数为 0、Collector 的导出器队列（`otelcol_exporter_queue_size` 除以 `_capacity`）低于一半，且错误率和 p95 延迟与前一天同时段相比保持平稳。只要有任意两项不达标就值得深入排查；若仅触及限额而无压力产生，则属于正常情况。
