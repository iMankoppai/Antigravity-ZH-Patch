using System.Configuration;
using System.Data;
using System.Windows;
using AntigravityZhManager.Services;

namespace AntigravityZhManager;

/// <summary>
/// Interaction logic for App.xaml
/// </summary>
public partial class App : Application
{
    private const string SessionMutexName = @"Local\AntigravityZhManager.ZhSession";
    private System.Threading.Mutex? _singleInstance;
    private System.Threading.Mutex? _sessionInstance;
    private System.Threading.EventWaitHandle? _showSignal;
    private System.Threading.RegisteredWaitHandle? _showRegistration;
    protected override void OnStartup(StartupEventArgs e)
    {
        bool launchChinese = Array.Exists(e.Args, arg => arg.Equals("--zh-session", StringComparison.OrdinalIgnoreCase));
        if (launchChinese)
        {
            _sessionInstance = new System.Threading.Mutex(true, SessionMutexName, out bool firstSession);
            if (!firstSession)
            {
                Shutdown();
                return;
            }
        }

        _showSignal = new System.Threading.EventWaitHandle(false, System.Threading.EventResetMode.AutoReset, @"Local\AntigravityZhManager.Show");
        _singleInstance = new System.Threading.Mutex(true, @"Local\AntigravityZhManager", out bool firstInstance);
        if (!firstInstance)
        {
            if (launchChinese)
                MessageBox.Show("汉化管理器已在运行。请从管理器的托盘菜单退出，再打开中文启动入口。", "Antigravity 中文启动", MessageBoxButton.OK, MessageBoxImage.Information);
            else if (System.Threading.Mutex.TryOpenExisting(SessionMutexName, out var session))
            {
                session.Dispose();
                MessageBox.Show("Antigravity 正在使用临时汉化。退出 Antigravity 后即可打开管理器。", "Antigravity 中文启动", MessageBoxButton.OK, MessageBoxImage.Information);
            }
            else
                _showSignal.Set();
            Shutdown();
            return;
        }

        if (launchChinese)
        {
            ShutdownMode = ShutdownMode.OnExplicitShutdown;
            base.OnStartup(e);
            RunChineseSession();
            return;
        }

        StartupUri = new Uri("MainWindow.xaml", UriKind.Relative);
        _showRegistration = System.Threading.ThreadPool.RegisterWaitForSingleObject(_showSignal, (_, _) =>
            Dispatcher.BeginInvoke(System.Windows.Threading.DispatcherPriority.ApplicationIdle, new Action(() =>
            {
                if (MainWindow is Window window) { window.Show(); window.WindowState = WindowState.Normal; window.Activate(); }
            })), null, System.Threading.Timeout.Infinite, false);
        base.OnStartup(e);

        string? updateError = Environment.GetEnvironmentVariable(Services.AppUpdater.FailureEnvironmentVariable);
        if (!string.IsNullOrEmpty(updateError))
        {
            Environment.SetEnvironmentVariable(Services.AppUpdater.FailureEnvironmentVariable, null);
            Dispatcher.BeginInvoke(System.Windows.Threading.DispatcherPriority.ApplicationIdle, new Action(() =>
                MessageBox.Show($"更新未完成，已启动原版本。\n\n{updateError}", "更新提示", MessageBoxButton.OK, MessageBoxImage.Warning)));
        }

        AppDomain.CurrentDomain.UnhandledException += (s, args) =>
        {
            LogAndShowException(args.ExceptionObject as Exception, "AppDomain UnhandledException");
        };

        DispatcherUnhandledException += (s, args) =>
        {
            LogAndShowException(args.Exception, "Dispatcher UnhandledException");
            args.Handled = true;
        };

        TaskScheduler.UnobservedTaskException += (s, args) =>
        {
            LogAndShowException(args.Exception, "TaskScheduler UnobservedTaskException");
            args.SetObserved();
        };
    }

    private async void RunChineseSession()
    {
        int exitCode = 0;
        try
        {
            await CdpSessionLauncher.RunAsync();
        }
        catch (Exception ex)
        {
            exitCode = 1;
            MessageBox.Show(ex.Message, "Antigravity 中文启动", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
        finally
        {
            Shutdown(exitCode);
        }
    }

    protected override void OnExit(ExitEventArgs e)
    {
        _showRegistration?.Unregister(null);
        _showSignal?.Dispose();
        _singleInstance?.Dispose();
        _sessionInstance?.Dispose();
        base.OnExit(e);
    }

    private static void LogAndShowException(Exception? ex, string source)
    {
        if (ex == null) return;
        string msg = $"[{DateTime.Now:yyyy-MM-dd HH:mm:ss}] [{source}] {ex}\n\n";
        try
        {
            System.IO.File.AppendAllText(System.IO.Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "crash.log"), msg);
        }
        catch { }
        MessageBox.Show($"软件运行发生异常：\n\n{ex.Message}\n\n若权限受限，请尝试以管理员身份运行。", "运行提示", MessageBoxButton.OK, MessageBoxImage.Warning);
    }
}

