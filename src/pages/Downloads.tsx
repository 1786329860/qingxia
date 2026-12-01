import { ArrowUpRight, ChevronRight, FileText, Wifi } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  CLIPBRIDGE_BYTES,
  CLIPBRIDGE_DOWNLOAD,
  CLIPBRIDGE_FILENAME,
  CLIPBRIDGE_SHA256,
  CLIPBRIDGE_VERSION,
  DOWNLOADS_PATH,
} from '../lib/downloads';
import { GAODAOXIANG_PATH, GAODAOXIANG_VERSION } from '../lib/gaodaoxiang';
import MemberDownload from '../components/MemberDownload';

const downloads = [
  {
    id: 'clipbridge',
    name: '同网剪贴板',
    artwork: '/tool-downloads/clipbridge.png',
    description: '在 Windows 电脑和安卓手机之间互传复制的文字。',
    platforms: ['Windows x64', 'Android 10 及以上'],
    version: CLIPBRIDGE_VERSION,
    size: `${(CLIPBRIDGE_BYTES / 1_000_000).toFixed(1)} MB`,
    requirement: '两台设备必须在同一个局域网内，例如连接同一个 Wi-Fi。',
    action: { label: '下载双端 ZIP', url: CLIPBRIDGE_DOWNLOAD, filename: CLIPBRIDGE_FILENAME },
    instructions: [
      '解压后，电脑运行 ClipBridge.exe，手机安装 ClipBridge-Android.apk。',
      '在手机打开「剪贴板互通」，扫描电脑配对码。',
      '电脑复制后可在手机粘贴。手机复制后，点「发送手机剪贴板」再到电脑粘贴。',
    ],
    sha256: CLIPBRIDGE_SHA256,
  },
  {
    id: 'gaodaoxiang',
    name: '稿到箱',
    description: '把文章、封面和配图定时送进指定公众号的微信草稿箱。',
    platforms: ['Windows 10 及以上（x64）'],
    version: GAODAOXIANG_VERSION,
    size: '32.6 MB',
    action: { label: '查看下载', url: GAODAOXIANG_PATH },
  },
];

export default function Downloads() {
  return (
    <div className="downloads-page">
      <header className="downloads-heading">
        <h1>工具下载</h1>
        <p>轻匣自制工具的安装包与使用说明。</p>
      </header>
      <ul className="download-list" aria-label="可下载工具">
        {downloads.map((tool) => (
          <li className="download-entry" key={tool.id}>
            <article aria-labelledby={tool.id}>
              <div className="download-entry-main">
                <div className="download-entry-icon" aria-hidden="true">
                  {tool.artwork ? (
                    <img src={tool.artwork} alt="" width="48" height="48" />
                  ) : (
                    <FileText size={24} />
                  )}
                </div>
                <div className="download-entry-info">
                  <h2 id={tool.id}>{tool.name}</h2>
                  <p>{tool.description}</p>
                  <ul className="download-entry-meta" aria-label="平台与版本">
                    {[...tool.platforms, `v${tool.version}`, tool.size].map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                  {tool.requirement && (
                    <p className="download-entry-requirement">
                      <Wifi size={16} aria-hidden="true" />
                      <strong>{tool.requirement}</strong>
                    </p>
                  )}
                </div>
                {tool.action.filename ? (
                  <MemberDownload
                    className="download-entry-action"
                    endpoint={tool.action.url}
                    filename={tool.action.filename}
                    returnPath={DOWNLOADS_PATH}
                    label={tool.action.label}
                  />
                ) : (
                  <Link
                    className="button button-secondary"
                    to={tool.action.url}
                    aria-label={`${tool.action.label} · ${tool.name}`}
                  >
                    {tool.action.label}
                    <ArrowUpRight size={16} aria-hidden="true" />
                  </Link>
                )}
                {tool.instructions && (
                  <details className="download-entry-details">
                    <summary>
                      <ChevronRight size={16} aria-hidden="true" />
                      安装与使用
                    </summary>
                    <ol>
                      {tool.instructions.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ol>
                    <p>支持纯文本。两台设备使用不同网络或手机流量时无法互传。</p>
                    <div className="download-entry-checksum">
                      <span>ZIP 的 SHA-256 校验值</span>
                      <code>{tool.sha256}</code>
                    </div>
                  </details>
                )}
              </div>
            </article>
          </li>
        ))}
      </ul>
    </div>
  );
}
