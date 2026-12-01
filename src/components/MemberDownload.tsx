import { useState } from 'react';
import { Download } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useMember } from './MemberSession';

export default function MemberDownload({
  endpoint,
  filename,
  returnPath,
  label,
  className,
}: {
  endpoint: string;
  filename: string;
  returnPath: string;
  label: string;
  className?: string;
}) {
  const { session, ready } = useMember();
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  async function download() {
    if (!session || busy) return;
    setBusy(true);
    setStatus('正在准备下载…');
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + session.access_token },
      });
      if (response.status === 401) {
        setStatus('登录已过期，请重新登录后下载。');
        return;
      }
      if (response.status !== 204) throw new Error('Download authorization failed');

      const link = document.createElement('a');
      link.href = endpoint;
      link.download = filename;
      document.body.append(link);
      link.click();
      link.remove();
      setStatus('已发起下载，请在浏览器的下载列表查看进度。');
    } catch {
      setStatus('暂时无法开始下载，请稍后重试。');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={className}>
      {session ? (
        <button className="button button-primary" disabled={busy} onClick={download}>
          <Download size={18} aria-hidden="true" />
          {label}
        </button>
      ) : ready || typeof window === 'undefined' ? (
        <Link
          className="button button-primary"
          to={'/account?next=' + encodeURIComponent(returnPath)}
        >
          登录后下载
        </Link>
      ) : (
        <span role="status">正在检查登录状态…</span>
      )}
      {session && status && <p role="status">{status}</p>}
    </div>
  );
}
