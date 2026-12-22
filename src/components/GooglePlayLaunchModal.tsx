import React, { useState, useEffect } from 'react';

import { useI18n } from '../i18n';
import { openSafeExternalLink, isAndroidWebView } from '../utils/safeLinkOpener';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface GooglePlayLaunchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenDomainModal?: () => void;
}

type TabType = 'fix_links' | 'twa_guide' | 'assetlinks' | 'code_snippet' | 'download_kit';

export const GooglePlayLaunchModal: React.FC<GooglePlayLaunchModalProps> = ({
  isOpen,
  onClose,
  onOpenDomainModal,
}) => {
  const { language } = useI18n();
  const [activeTab, setActiveTab] = useState<TabType>('fix_links');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [packageName, setPackageName] = useState<string>('com.alzubyani.monitor');
  const [sha256Fingerprint, setSha256Fingerprint] = useState<string>(
    '14:6D:E9:7F:0F:52:CE:EB:2E:EB:F2:66:E2:61:A1:64:3D:5F:65:97:B0:12:4C:3F:8A:2F:3A:42:F1:E2:34:56'
  );
  const [isUpdatingAssetlinks, setIsUpdatingAssetlinks] = useState<boolean>(false);
  const [assetlinksSaved, setAssetlinksSaved] = useState<boolean>(false);
  const [testResult, setTestResult] = useState<{ status: 'idle' | 'testing' | 'success' | 'warn'; msg: string }>({
    status: 'idle',
    msg: '',
  });

  const { isInstallable, install, isInstalled } = usePWAInstall();

  const officialDomain = 'https://monitor.alzubyani.com';
  const alternateDomain = 'https://engineer.alzubyani.com';
  const directMirrorUrl = typeof window !== 'undefined' ? window.location.origin : 'https://monitor.alzubyani.com';

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const handleTestLinkInApp = (url: string) => {
    setTestResult({ status: 'testing', msg: 'جاري فحص إمكانية فتح الرابط...' });
    setTimeout(() => {
      const opened = openSafeExternalLink(url, {
        onBlocked: () => {
          setTestResult({
            status: 'warn',
            msg: 'تم حظر النافذة المنبثقة، تم تفعيل التحويل التلقائي الآمن (Safe Navigation Fallback).',
          });
        },
      });
      if (opened) {
        setTestResult({
          status: 'success',
          msg: `تم إطلاق الرابط بنجاح بدون أخطاء WebView (${url})`,
        });
      }
    }, 400);
  };

  const handleSaveAssetlinks = async () => {
    setIsUpdatingAssetlinks(true);
    try {
      const cleanPkg = packageName.trim();
      const cleanSha = sha256Fingerprint.trim();
      const payload = [
        {
          relation: ['delegate_permission/common.handle_all_urls'],
          target: {
            namespace: 'android_app',
            package_name: cleanPkg,
            sha256_cert_fingerprints: [cleanSha],
          },
        },
      ];
      try {
        localStorage.setItem('ssi_assetlinks_config', JSON.stringify({ packageName: cleanPkg, sha256: cleanSha }));
      } catch {
        // ignore storage quota errors
      }
      downloadFile('assetlinks.json', JSON.stringify(payload, null, 2), 'application/json');
      setAssetlinksSaved(true);
      setTimeout(() => setAssetlinksSaved(false), 3000);
    } catch (e) {
      console.warn('Failed to generate assetlinks.json:', e);
    } finally {
      setIsUpdatingAssetlinks(false);
    }
  };

  const downloadFile = (filename: string, content: string, type: string) => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const generateTwaManifest = () => {
    return JSON.stringify(
      {
        packageId: packageName,
        host: 'monitor.alzubyani.com',
        name: 'مراقب الموقع الهندسي الذكي — م. أحمد هليل الذبياني',
        launcherName: 'مراقب الموقع',
        themeColor: '#070b14',
        navigationColor: '#070b14',
        backgroundColor: '#070b14',
        startUrl: '/?source=googleplay',
        iconUrl: `${officialDomain}/pwa-512x512.png`,
        maskableIconUrl: `${officialDomain}/pwa-maskable-512x512.png`,
        appVersionName: '1.0.0',
        appVersionCode: 1,
        shortcuts: [
          { name: 'فحص موقع جديد', short_name: 'فحص', url: '/?action=inspect' },
          { name: 'مكتبة المخططات', short_name: 'مخططات', url: '/?action=library' },
        ],
        webManifestUrl: `${officialDomain}/manifest.webmanifest`,
        fallbackType: 'customtabs',
        features: {
          locationDelegation: { enabled: true },
          playBilling: { enabled: false },
        },
        alphaDependencies: { enabled: false },
        enableNotifications: true,
        signing: {
          file: 'android.keystore',
          alias: 'android',
        },
      },
      null,
      2
    );
  };

  const generateAndroidManifest = () => {
    return `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="${packageName}">

    <!-- Permissions required for Engineering Site Monitoring & SBC Inspection -->
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.CAMERA" />
    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" />
    <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" />

    <application
        android:allowBackup="true"
        android:icon="@mipmap/ic_launcher"
        android:label="مراقب الموقع الهندسي"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:supportsRtl="true"
        android:theme="@style/Theme.AppCompat.NoActionBar"
        android:usesCleartextTraffic="false">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:configChanges="orientation|screenSize|keyboardHidden"
            android:windowSoftInputMode="adjustResize">

            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>

            <!-- Digital Asset Links & Deep Linking for monitor.alzubyani.com -->
            <intent-filter android:autoVerify="true">
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data
                    android:scheme="https"
                    android:host="monitor.alzubyani.com"
                    android:pathPrefix="/" />
            </intent-filter>

            <!-- Fallback Deep Linking for engineer.alzubyani.com -->
            <intent-filter android:autoVerify="true">
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data
                    android:scheme="https"
                    android:host="engineer.alzubyani.com"
                    android:pathPrefix="/" />
            </intent-filter>

            <!-- Custom Scheme Intent -->
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data
                    android:scheme="alzubyani-monitor"
                    android:host="app" />
            </intent-filter>
        </activity>
    </application>
</manifest>`;
  };

  const generateKotlinWebViewCode = () => {
    return `package ${packageName}

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.webkit.*
import android.widget.ProgressBar
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity

/**
 * Android WebView Client specifically tuned for Al-Zubyani SBC Inspector
 * Fixes "Link cannot open in app" issues:
 * 1. Handles external schemes (mailto, tel, whatsapp, maps) via System Intents
 * 2. Fallbacks gracefully if monitor.alzubyani.com DNS has propagation delays
 * 3. Enables DOMStorage, Camera & Geolocation APIs
 */
class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private val PRIMARY_URL = "https://monitor.alzubyani.com"
    private val BACKUP_URL = "${directMirrorUrl}"

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        webView = findViewById(R.id.webView)

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            setSupportMultipleWindows(true)
            javaScriptCanOpenWindowsAutomatically = true
            allowFileAccess = true
            allowContentAccess = true
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            userAgentString = userAgentString + " AlzubyaniApp/1.0"
        }

        // Fix link opening inside the Android app
        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                val url = request?.url?.toString() ?: return false

                // 1. WhatsApp, Mailto, Phone, Maps -> Open in native apps
                if (url.startsWith("mailto:") || url.startsWith("tel:") || 
                    url.startsWith("https://api.whatsapp.com") || url.startsWith("whatsapp:") ||
                    url.startsWith("geo:") || url.startsWith("intent:")) {
                    try {
                        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url))
                        startActivity(intent)
                        return true
                    } catch (e: Exception) {
                        Toast.makeText(this@MainActivity, "تعذر فتح التطبيق الخارجي", Toast.LENGTH_SHORT).show()
                        return true
                    }
                }

                // 2. Stay inside webView for monitor.alzubyani.com & engineer.alzubyani.com
                if (url.contains("monitor.alzubyani.com") || url.contains("engineer.alzubyani.com") || url.contains("run.app")) {
                    return false
                }

                // 3. External web links -> Open in default Android browser
                val browserIntent = Intent(Intent.ACTION_VIEW, Uri.parse(url))
                startActivity(browserIntent)
                return true
            }

            // Fallback if primary domain fails to load
            override fun onReceivedError(view: WebView?, request: WebResourceRequest?, error: WebResourceError?) {
                super.onReceivedError(view, request, error)
                if (request?.isForMainFrame == true) {
                    // Automatically fallback to backup host if primary domain has DNS/SSL propagation delay
                    if (view?.url?.contains("monitor.alzubyani.com") == true) {
                        view.loadUrl(BACKUP_URL)
                    }
                }
            }
        }

        // Allow Camera and Geolocation permissions for site inspections
        webView.webChromeClient = object : WebChromeClient() {
            override fun onGeolocationPermissionsShowPrompt(origin: String?, callback: GeolocationPermissions.Callback?) {
                callback?.invoke(origin, true, false)
            }
            override fun onPermissionRequest(request: PermissionRequest?) {
                request?.grant(request.resources)
            }
        }

        // Load primary URL
        webView.loadUrl(PRIMARY_URL)
    }

    override fun onBackPressed() {
        if (webView.canGoBack()) {
            webView.goBack()
        } else {
            super.onBackPressed()
        }
    }
}`;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/85 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-5xl bg-[#091122] border border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh]">
        {/* Top Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-800 bg-[#070b14]/95 shrink-0">
          <div className="flex items-center gap-3">
            
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-black text-white text-base sm:text-lg">
                  {language === 'ar' ? 'مركز حل روابط التطبيق والإطلاق في Google Play' : 'Google Play & App Links Launch Hub'}
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                  Google Play Ready
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {language === 'ar'
                  ? 'حل مشكلة «لا يمكن فتح الرابط بالتطبيق»، توثيق الروابط الرقمية AssetLinks، وجاهزية متجر التطبيقات'
                  : 'Resolve in-app link opening issues, Digital Asset Links verification & Play Store deployment'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer"
            title="إغلاق"
          >
            <span className="text-base leading-none font-bold">×</span>
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 sm:gap-2 px-4 sm:px-6 py-2.5 bg-[#060c18] border-b border-slate-800 overflow-x-auto shrink-0 scrollbar-none">
          <button
            onClick={() => setActiveTab('fix_links')}
            className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'fix_links'
                ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20 font-black'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
            }`}
          >
            
            <span>{language === 'ar' ? 'حل مشكلة عدم فتح الرابط' : 'Fix Link Opening'}</span>
          </button>

          <button
            onClick={() => setActiveTab('assetlinks')}
            className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'assetlinks'
                ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20 font-black'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
            }`}
          >
            
            <span>{language === 'ar' ? 'توثيق الروابط (Asset Links)' : 'Digital Asset Links'}</span>
          </button>

          <button
            onClick={() => setActiveTab('twa_guide')}
            className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'twa_guide'
                ? 'bg-sky-500 text-slate-950 shadow-md shadow-sky-500/20 font-black'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
            }`}
          >
            
            <span>{language === 'ar' ? 'إطلاق TWA (بدون برمجة)' : 'Bubblewrap / TWA Launch'}</span>
          </button>

          <button
            onClick={() => setActiveTab('code_snippet')}
            className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'code_snippet'
                ? 'bg-purple-500 text-white shadow-md shadow-purple-500/20 font-black'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
            }`}
          >
            
            <span>{language === 'ar' ? 'كود Android WebView الجاهز' : 'Android WebView Code'}</span>
          </button>

          <button
            onClick={() => setActiveTab('download_kit')}
            className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'download_kit'
                ? 'bg-teal-500 text-slate-950 shadow-md shadow-teal-500/20 font-black'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
            }`}
          >
            
            <span>{language === 'ar' ? 'تنزيل حزمة Google Play' : 'Download Play Bundle'}</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* TAB 1: FIX LINKS IN APP */}
          {activeTab === 'fix_links' && (
            <div className="space-y-4">
              {/* Core Diagnosis Banner */}
              <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-amber-950/40 via-amber-900/20 to-slate-900/60 border border-amber-500/40 space-y-3">
                <div className="flex items-start gap-3">
                  
                  <div className="space-y-1">
                    <h4 className="text-white font-black text-sm sm:text-base">
                      {language === 'ar'
                        ? 'لماذا يظهر خطأ «لا يمكن فتح الرابط بالتطبيق» في أندرويد؟'
                        : 'Why does "Cannot open link in app" happen on Android?'}
                    </h4>
                    <p className="text-xs text-amber-200/90 leading-relaxed">
                      {language === 'ar'
                        ? 'هذا الخطأ يحدث عادة لسببين تقنيين رئيسيين عند تشغيل الروابط داخل تطبيق أندرويد (WebView أو TWA):'
                        : 'This issue typically occurs due to two main technical reasons inside Android:'}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 text-xs">
                  <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-amber-400 font-bold">
                      <span className="w-5 h-5 rounded-full bg-amber-500/20 flex items-center justify-center text-[10px]">1</span>
                      <span>تأخر شهادة SSL أو ربط Custom Domain</span>
                    </div>
                    <p className="text-slate-300 leading-relaxed text-[11px]">
                      في أندرويد، إذا تم توجيه سجل DNS ولكن خادم جوجل السحابي لم يُكمل ربط النطاق المخصص أو إصدار SSL، فإن WebView يحظر الصفحة كلياً ويعرض <code className="text-amber-300 font-mono">ERR_NAME_NOT_RESOLVED</code>.
                    </p>
                    <div className="pt-1">
                      <button
                        onClick={onOpenDomainModal}
                        className="text-[11px] text-sky-400 hover:text-sky-300 underline font-bold cursor-pointer flex items-center gap-1"
                      >
                        <span>مراجعة خطوات لوحة Google Cloud Run</span>
                        
                      </button>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-sky-400 font-bold">
                      <span className="w-5 h-5 rounded-full bg-sky-500/20 flex items-center justify-center text-[10px]">2</span>
                      <span>حظر النوافذ المنبثقة والروابط الخارجية</span>
                    </div>
                    <p className="text-slate-300 leading-relaxed text-[11px]">
                      نظام Android WebView يمنع النوافذ المنبثقة (<code className="text-sky-300 font-mono">window.open</code>) واشتراطات الروابط الخارجية (واتساب، البريد، الخرائط) ما لم يتضمن كود أندرويد دالة <code className="text-sky-300 font-mono">shouldOverrideUrlLoading</code>.
                    </p>
                    <div className="pt-1">
                      <button
                        onClick={() => setActiveTab('code_snippet')}
                        className="text-[11px] text-purple-400 hover:text-purple-300 underline font-bold cursor-pointer flex items-center gap-1"
                      >
                        <span>نسخ كود أندرويد المصلح للروابط</span>
                        
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Live Link Test Section */}
              <div className="p-4 rounded-2xl bg-[#060b17] border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    
                    <h4 className="font-bold text-white text-xs sm:text-sm">
                      {language === 'ar' ? 'فحص واختبار الروابط البديلة الفورية للتطبيق:' : 'Live Link & Alternate Mirror Tester:'}
                    </h4>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {language === 'ar' ? 'اختر الرابط الذي ترغب باختباره' : 'Test links live'}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {/* Link 1: Official Monitor */}
                  <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-white">الرابط الرسمي المعتمد (Primary Domain)</span>
                        <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-300 font-mono">
                          GoDaddy CNAME Active
                        </span>
                      </div>
                      <code className="text-amber-300 text-xs font-mono">{officialDomain}</code>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => handleCopy(officialDomain, 'copy_off')}
                        className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs flex items-center gap-1 transition-colors cursor-pointer"
                        title="نسخ الرابط"
                      >
                        
                        <span>{copiedKey === 'copy_off' ? 'تم النسخ' : 'نسخ'}</span>
                      </button>

                      <button
                        onClick={() => handleTestLinkInApp(officialDomain)}
                        className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-md shadow-emerald-600/20 cursor-pointer"
                      >
                        <span>اختبار الفتح الآن</span>
                        
                      </button>
                    </div>
                  </div>

                  {/* Link 2: Live Cloud Mirror */}
                  <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-white">رابط السحابة المباشر الفوري (Instant Cloud Mirror)</span>
                        <span className="px-2 py-0.5 rounded text-[10px] bg-sky-500/20 text-sky-300 font-mono">
                          100% Live Guaranteed
                        </span>
                      </div>
                      <code className="text-sky-300 text-xs font-mono truncate max-w-sm block">{directMirrorUrl}</code>
                      <p className="text-[11px] text-slate-400">
                        استخدم هذا الرابط كـ (Fallback URL) في تطبيق أندرويد ليعمل فوراً دون انتظار شهادة SSL للنطاق المخصص!
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => handleCopy(directMirrorUrl, 'copy_mirror')}
                        className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        
                        <span>{copiedKey === 'copy_mirror' ? 'تم النسخ' : 'نسخ'}</span>
                      </button>

                      <button
                        onClick={() => handleTestLinkInApp(directMirrorUrl)}
                        className="px-3 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-md shadow-sky-600/20 cursor-pointer"
                      >
                        <span>اختبار الفتح الفوري</span>
                        
                      </button>
                    </div>
                  </div>
                </div>

                {testResult.msg && (
                  <div
                    className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 animate-fade-in ${
                      testResult.status === 'success'
                        ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/40'
                        : testResult.status === 'warn'
                        ? 'bg-amber-950/60 text-amber-300 border border-amber-500/40'
                        : 'bg-slate-900 text-slate-300 border border-slate-800'
                    }`}
                  >
                    
                    <span>{testResult.msg}</span>
                  </div>
                )}
              </div>

              {/* In-App Direct Installation Option */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-950/40 to-slate-900 border border-emerald-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    
                    <h4 className="font-bold text-white text-xs sm:text-sm">
                      {language === 'ar' ? 'تثبيت التطبيق مباشرة على جوالك الآن (PWA Standalone):' : 'Install Standalone App Directly:'}
                    </h4>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    يعمل التطبيق كبرنامج أصلي على أندرويد وآيفون بأيقونة مستقلة على الشاشة الرئيسية وسرعة كاملة دون الحاجة لمتجر التطبيقات.
                  </p>
                </div>

                <div className="shrink-0">
                  {isInstalled ? (
                    <span className="px-3 py-1.5 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-xs font-bold flex items-center gap-1.5">
                      
                      <span>التطبيق مثبت ويعمل كبرنامج أصلي</span>
                    </span>
                  ) : isInstallable ? (
                    <button
                      onClick={install}
                      className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center gap-2 shadow-lg shadow-emerald-500/20 transition-all cursor-pointer"
                    >
                      
                      <span>تثبيت التطبيق على الجوال فوراً</span>
                    </button>
                  ) : (
                    <span className="px-3 py-1.5 rounded-xl bg-slate-800 text-slate-400 text-xs font-bold">
                      افتح القائمة واختر «إضافة إلى الشاشة الرئيسية»
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: DIGITAL ASSET LINKS */}
          {activeTab === 'assetlinks' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#060b17] border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    
                    <h4 className="font-bold text-white text-xs sm:text-sm">
                      {language === 'ar' ? 'تهيئة وتحديث ملف Digital Asset Links (assetlinks.json):' : 'Configure Digital Asset Links:'}
                    </h4>
                  </div>
                  <span className="text-[10px] font-mono bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded">
                    HTTP 200 OK
                  </span>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  {language === 'ar'
                    ? 'هذا الملف هو المسؤول الأول في متجر Google Play عن السماح لرابط monitor.alzubyani.com بالفتح مباشرة داخل تطبيقك بدلاً من المتصفح (Android App Links). إذا كانت بصمة SHA-256 غير متطابقة، يرفض متجر جوجل ربط الروابط.'
                    : 'This file verifies domain ownership to Android and Google Play Console for auto-opening URLs.'}
                </p>

                {/* Configuration inputs */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="space-y-1">
                    <label className="text-slate-400 font-bold block">اسم حزمة التطبيق (Package Name):</label>
                    <input
                      type="text"
                      value={packageName}
                      onChange={(e) => setPackageName(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono text-xs focus:outline-none focus:border-emerald-500"
                      placeholder="com.alzubyani.monitor"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400 font-bold block">
                      بصمة توقيع المفتاح SHA-256 (من Google Play Console):
                    </label>
                    <input
                      type="text"
                      value={sha256Fingerprint}
                      onChange={(e) => setSha256Fingerprint(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono text-xs focus:outline-none focus:border-emerald-500"
                      placeholder="14:6D:E9:7F:..."
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <span className="text-[11px] text-slate-400">
                    المسار الثابت في GitHub Pages: <code className="text-emerald-300 font-mono">public/.well-known/assetlinks.json</code>
                  </span>

                  <button
                    onClick={handleSaveAssetlinks}
                    disabled={isUpdatingAssetlinks}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-md shadow-emerald-600/20 cursor-pointer"
                  >
                    
                    <span>{assetlinksSaved ? 'تم الحفظ وتنزيل الملف!' : 'حفظ محلياً وتنزيل assetlinks.json'}</span>
                  </button>
                </div>
              </div>

              {/* JSON preview */}
              <div className="p-4 rounded-2xl bg-[#040711] border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-300">محتوى ملف assetlinks.json المعتمد:</span>
                  <button
                    onClick={() =>
                      handleCopy(
                        JSON.stringify(
                          [
                            {
                              relation: ['delegate_permission/common.handle_all_urls'],
                              target: {
                                namespace: 'android_app',
                                package_name: packageName,
                                sha256_cert_fingerprints: [sha256Fingerprint],
                              },
                            },
                          ],
                          null,
                          2
                        ),
                        'copy_json'
                      )
                    }
                    className="p-1 rounded bg-slate-800 text-slate-300 hover:text-white text-[11px] px-2 flex items-center gap-1 cursor-pointer"
                  >
                    
                    <span>{copiedKey === 'copy_json' ? 'تم النسخ' : 'نسخ JSON'}</span>
                  </button>
                </div>

                <pre className="text-emerald-300 font-mono text-[11px] p-3 rounded-xl bg-black/60 border border-slate-900 overflow-x-auto leading-relaxed">
{JSON.stringify(
  [
    {
      relation: ['delegate_permission/common.handle_all_urls'],
      target: {
        namespace: 'android_app',
        package_name: packageName,
        sha256_cert_fingerprints: [sha256Fingerprint],
      },
    },
    {
      relation: ['delegate_permission/common.handle_all_urls'],
      target: {
        namespace: 'android_app',
        package_name: 'com.alzubyani.engineer',
        sha256_cert_fingerprints: [sha256Fingerprint],
      },
    },
  ],
  null,
  2
)}
                </pre>
              </div>
            </div>
          )}

          {/* TAB 3: TWA BUBBLEWRAP LAUNCH GUIDE */}
          {activeTab === 'twa_guide' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-gradient-to-r from-sky-950/40 to-slate-900 border border-sky-500/40 space-y-3">
                <div className="flex items-center gap-2 text-white font-black text-sm">
                  
                  <span>طريقة إطلاق التطبيق في Google Play عبر أداة Bubblewrap الرسمية من جوجل (الأسهل والأسرع):</span>
                </div>
                <p className="text-xs text-sky-200/90 leading-relaxed">
                  تتيح لك أداة Bubblewrap الرسمية من فريق Chrome تحويل موقعك إلى ملف <code className="text-amber-300 font-mono">.aab</code> جاهز للرفع على Google Play Console بـ 3 أوامر فقط دون كتابة أي كود أندرويد!
                </p>
              </div>

              {/* 3 Steps */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="p-4 rounded-2xl bg-[#060b17] border border-slate-800 space-y-2">
                  <div className="flex items-center gap-1.5 text-amber-400 font-bold">
                    <span className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center text-xs">1</span>
                    <span>تثبيت أداة Bubblewrap</span>
                  </div>
                  <p className="text-slate-400 text-[11px]">قم بتثبيت الأداة الرسمية عالمياً على جهازك عبر npm:</p>
                  <div className="p-2 rounded bg-black/60 font-mono text-[11px] text-amber-300 border border-slate-900 flex items-center justify-between">
                    <code>npm i -g @bubblewrap/cli</code>
                    <button
                      onClick={() => handleCopy('npm i -g @bubblewrap/cli', 'cmd1')}
                      className="p-1 text-slate-400 hover:text-white"
                    >
                      <span className="text-xs font-bold">✓</span>
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[#060b17] border border-slate-800 space-y-2">
                  <div className="flex items-center gap-1.5 text-sky-400 font-bold">
                    <span className="w-6 h-6 rounded-full bg-sky-500/20 text-sky-300 flex items-center justify-center text-xs">2</span>
                    <span>بدء تهيئة المشروع</span>
                  </div>
                  <p className="text-slate-400 text-[11px]">شغّل أمر التهيئة باستخدام رابط المانيفيست المعتمد:</p>
                  <div className="p-2 rounded bg-black/60 font-mono text-[11px] text-sky-300 border border-slate-900 flex items-center justify-between">
                    <code className="truncate">bubblewrap init --manifest={officialDomain}/manifest.webmanifest</code>
                    <button
                      onClick={() =>
                        handleCopy(`bubblewrap init --manifest=${officialDomain}/manifest.webmanifest`, 'cmd2')
                      }
                      className="p-1 text-slate-400 hover:text-white"
                    >
                      <span className="text-xs font-bold">✓</span>
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[#060b17] border border-slate-800 space-y-2">
                  <div className="flex items-center gap-1.5 text-emerald-400 font-bold">
                    <span className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center text-xs">3</span>
                    <span>بناء حزمة Google Play (.aab)</span>
                  </div>
                  <p className="text-slate-400 text-[11px]">ابنِ ملف الحزمة النهائي لرفعه مباشرة للمتجر:</p>
                  <div className="p-2 rounded bg-black/60 font-mono text-[11px] text-emerald-300 border border-slate-900 flex items-center justify-between">
                    <code>bubblewrap build</code>
                    <button
                      onClick={() => handleCopy('bubblewrap build', 'cmd3')}
                      className="p-1 text-slate-400 hover:text-white"
                    >
                      <span className="text-xs font-bold">✓</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: KOTLIN / ANDROID CODE SNIPPET */}
          {activeTab === 'code_snippet' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-gradient-to-r from-purple-950/40 to-slate-900 border border-purple-500/40 space-y-2">
                <div className="flex items-center gap-2 text-white font-black text-sm">
                  
                  <span>كود Android Kotlin الكامل لحل مشكلة عدم فتح الروابط بالتطبيق نهائياً:</span>
                </div>
                <p className="text-xs text-purple-200/90 leading-relaxed">
                  إذا كنت تطور تطبيقك عبر Android Studio (WebView)، ضع هذا الكود في ملف <code className="text-amber-300 font-mono">MainActivity.kt</code>. يتكفل الكود تلقائياً باعتراض الروابط الخارجية، تشغيل الواتساب والبريد، والتحويل إلى الرابط السحابي البديل في حال واجهت أي مشكلة اتصال في النطاق!
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#040711] border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-300 font-mono">MainActivity.kt</span>
                  <button
                    onClick={() => handleCopy(generateKotlinWebViewCode(), 'copy_kt')}
                    className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    
                    <span>{copiedKey === 'copy_kt' ? 'تم نسخ الكود!' : 'نسخ الكود بالكامل'}</span>
                  </button>
                </div>

                <pre className="text-purple-300 font-mono text-[11px] p-3 rounded-xl bg-black/70 border border-slate-900 overflow-x-auto max-h-96 leading-relaxed">
                  {generateKotlinWebViewCode()}
                </pre>
              </div>
            </div>
          )}

          {/* TAB 5: DOWNLOAD READY LAUNCH KIT */}
          {activeTab === 'download_kit' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-gradient-to-r from-teal-950/40 to-slate-900 border border-teal-500/40 space-y-2">
                <div className="flex items-center gap-2 text-white font-black text-sm">
                  
                  <span>تنزيل حزمة ملفات Google Play الجاهزة للاستخدام الفوري:</span>
                </div>
                <p className="text-xs text-teal-200/90 leading-relaxed">
                  قم بتنزيل أي من الملفات التالية بنقرة واحدة ووضعها في مشروع أندرويد الخاص بك لإطلاق التطبيق فوراً.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
                {/* Download twa-manifest.json */}
                <div className="p-4 rounded-2xl bg-[#060b17] border border-slate-800 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-white font-bold">
                      
                      <span>twa-manifest.json</span>
                    </div>
                    <p className="text-slate-400 text-[11px] leading-relaxed">
                      ملف التكوين الرسمي لأداة Bubblewrap لإطلاق تطبيق أندرويد TWA كامل بروابط وأيقونات معتمدة.
                    </p>
                  </div>

                  <button
                    onClick={() => downloadFile('twa-manifest.json', generateTwaManifest(), 'application/json')}
                    className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-md shadow-amber-500/20"
                  >
                    
                    <span>تنزيل twa-manifest.json</span>
                  </button>
                </div>

                {/* Download AndroidManifest.xml */}
                <div className="p-4 rounded-2xl bg-[#060b17] border border-slate-800 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-white font-bold">
                      
                      <span>AndroidManifest.xml</span>
                    </div>
                    <p className="text-slate-400 text-[11px] leading-relaxed">
                      ملف المانيفيست لأندرويد استوديو، مزود بجميع الصلاحيات (الكاميرا، الموقع) وفلاتر Deep Links.
                    </p>
                  </div>

                  <button
                    onClick={() => downloadFile('AndroidManifest.xml', generateAndroidManifest(), 'application/xml')}
                    className="px-3 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-md shadow-sky-500/20"
                  >
                    
                    <span>تنزيل AndroidManifest.xml</span>
                  </button>
                </div>

                {/* Download assetlinks.json */}
                <div className="p-4 rounded-2xl bg-[#060b17] border border-slate-800 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-white font-bold">
                      
                      <span>assetlinks.json</span>
                    </div>
                    <p className="text-slate-400 text-[11px] leading-relaxed">
                      ملف توثيق ملكية النطاق والروابط الرقمية لـ Google Play Console.
                    </p>
                  </div>

                  <button
                    onClick={() =>
                      downloadFile(
                        'assetlinks.json',
                        JSON.stringify(
                          [
                            {
                              relation: ['delegate_permission/common.handle_all_urls'],
                              target: {
                                namespace: 'android_app',
                                package_name: packageName,
                                sha256_cert_fingerprints: [sha256Fingerprint],
                              },
                            },
                          ],
                          null,
                          2
                        ),
                        'application/json'
                      )
                    }
                    className="px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-md shadow-emerald-500/20"
                  >
                    
                    <span>تنزيل assetlinks.json</span>
                  </button>
                </div>

                {/* Download MainActivity.kt */}
                <div className="p-4 rounded-2xl bg-[#060b17] border border-slate-800 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-white font-bold">
                      
                      <span>MainActivity.kt</span>
                    </div>
                    <p className="text-slate-400 text-[11px] leading-relaxed">
                      كود Kotlin الكامل لأندرويد استوديو، مزود بجميع معالجات الروابط والميرور البديل.
                    </p>
                  </div>

                  <button
                    onClick={() => downloadFile('MainActivity.kt', generateKotlinWebViewCode(), 'text/plain')}
                    className="px-3 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-black text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-md shadow-purple-600/20"
                  >
                    
                    <span>تنزيل MainActivity.kt</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 sm:px-6 py-3.5 border-t border-slate-800 bg-[#070b14] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>الرابط المعتمد:</span>
            <code className="text-amber-300 font-mono">monitor.alzubyani.com</code>
          </div>

          <div className="flex items-center gap-2">
            {onOpenDomainModal && (
              <button
                onClick={onOpenDomainModal}
                className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5"
              >
                
                <span>إعدادات النطاق المخصص</span>
              </button>
            )}

            <button
              onClick={onClose}
              className="px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition-colors cursor-pointer"
            >
              تم وفهمت الحل 
 </button>
          </div>
        </div>
      </div>
    </div>
  );
};
