import { Component, ErrorInfo, ReactNode } from 'react';


interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message || 'حدث خطأ غير متوقع' };
  }

  public override componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error in React component tree:', error, errorInfo);
  }

  private clearAppStorage = () => {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && (key.startsWith('sbc_') || key.includes('inspector') || key.includes('report') || key.includes('project'))) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((k) => {
        try {
          localStorage.removeItem(k);
        } catch {
          // ignore
        }
      });
    } catch {
      // ignore
    }

    try {
      sessionStorage.clear();
    } catch {
      // ignore
    }
  };

  private handleReset = () => {
    try {
      this.clearAppStorage();
    } catch {
      // ignore
    }
    this.setState({ hasError: false, errorMessage: '' });
    try {
      window.location.href = window.location.origin + window.location.pathname;
    } catch {
      window.location.reload();
    }
  };

  private handleHardReload = () => {
    try {
      this.clearAppStorage();
    } catch {
      // ignore
    }
    this.setState({ hasError: false, errorMessage: '' });
    try {
      window.location.href = window.location.origin + window.location.pathname + '?reset=' + Date.now();
    } catch {
      window.location.reload();
    }
  };

  public override render() {
    if (this.state.hasError) {
      const isEn = typeof document !== 'undefined' && document.documentElement.lang === 'en';
      return (
        <div dir={isEn ? 'ltr' : 'rtl'} className="min-h-screen bg-[#070b14] text-slate-100 flex items-center justify-center p-6 font-sans">
          <div className="bg-[#0d1424] border border-rose-800/80 rounded-3xl p-8 max-w-lg w-full text-center shadow-2xl space-y-5">
            
            
            <div className="space-y-2">
              <h2 className="text-xl font-black text-white font-serif">
                {isEn ? 'Inspection System Recovery Notice' : 'تنبيه تشغيلي في منظومة الفحص'}
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                {isEn
                  ? 'System stability has been restored safely. Reload the session to resume your site inspection workflow.'
                  : 'تم استعادة استقرار النظام وتفادي توقف التطبيق. يمكنك إعادة تحميل الجلسة لاستئناف العمل ومتابعة الفحص.'}
              </p>
              {this.state.errorMessage && (
                <div className="bg-slate-950/80 p-3 rounded-xl border border-slate-800 text-xs font-mono text-rose-300 text-left" dir="ltr">
                  {this.state.errorMessage}
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <button
                onClick={this.handleReset}
                className="w-full sm:w-auto px-6 py-3 bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-black rounded-xl text-sm shadow-lg hover:from-emerald-400 hover:to-teal-400 transition-all flex items-center justify-center gap-2"
              >
                
                <span>{isEn ? 'Resume Inspection Now' : 'استئناف الفحص الآن'}</span>
              </button>
              <button
                onClick={this.handleHardReload}
                className="w-full sm:w-auto px-5 py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl text-xs border border-slate-700 transition-all flex items-center justify-center gap-2"
              >
                <span>{isEn ? 'Clean Reload' : 'إعادة تحميل نظيفة'}</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
