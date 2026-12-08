import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  Heart,
  History,
  ImagePlay,
  LockKeyhole,
  MessagesSquare,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { categories, tools, type ToolMeta } from '../lib/registry';
import { useFavorites, useRecentTools } from '../lib/preferences';
import { DOWNLOADS_PATH } from '../lib/downloads';

const BreathingBox = lazy(() => import('./BreathingBox'));

const QUICK_SCENARIOS = [
  { id: 'image-compress', label: '图片压缩', category: 'image' },
  { id: 'pdf-merge', label: 'PDF 合并', category: 'pdf' },
  { id: 'video-gif', label: '视频转 GIF', category: 'media' },
  { id: 'wheel', label: '转盘抽奖', category: 'fun' },
];

function ToolCard({
  tool,
  index,
  onFavorite,
}: {
  tool: ToolMeta;
  index: number;
  onFavorite: (message: string) => void;
}) {
  const { isFavorite, toggleFavorite } = useFavorites();
  const Icon = tool.icon;
  const categoryLabel =
    categories.find((category) => category.id === tool.category)?.label || '实用工具';

  return (
    <article
      className={`tool-card category-${tool.category} ${isFavorite(tool.id) ? 'is-saved' : ''} ${tool.featured ? 'is-featured' : ''}`}
      style={{ '--card-index': Math.min(index, 12) } as React.CSSProperties}
    >
      <Link to={`/tool/${tool.id}`} className="tool-card-link">
        <div className="tool-card-top-row">
          <span className="tool-icon">
            <Icon size={20} strokeWidth={2.2} />
          </span>
          <div className="tool-card-heading">
            <span className="tool-card-cat-mini">{categoryLabel}</span>
            <h3>{tool.name}</h3>
          </div>
        </div>
        <p>{tool.description}</p>
        <div className="tool-card-bottom">
          <span className={`tool-mode-inline ${tool.mode === 'link' ? 'is-link' : ''}`}>
            <span className="tool-mode-dot" aria-hidden="true" />
            {tool.mode === 'link' ? '链接解析' : '本地处理'}
          </span>
          <span className="card-open">
            打开
            <ArrowUpRight size={14} strokeWidth={2.4} />
          </span>
        </div>
      </Link>
      <button
        type="button"
        className={`favorite-button ${isFavorite(tool.id) ? 'is-favorite' : ''}`}
        onClick={() => {
          onFavorite(isFavorite(tool.id) ? `已取消收藏${tool.name}` : `已收藏${tool.name}`);
          toggleFavorite(tool.id);
        }}
        aria-label={isFavorite(tool.id) ? `取消收藏${tool.name}` : `收藏${tool.name}`}
        aria-pressed={isFavorite(tool.id)}
      >
        <Heart size={15} fill={isFavorite(tool.id) ? 'currentColor' : 'none'} />
      </button>
    </article>
  );
}

export default function Home() {
  const [params, setParams] = useSearchParams();
  const { hash, key: locationKey } = useLocation();
  const category = params.get('category') || 'all';
  const view = params.get('view') || 'all';
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<'default' | 'name'>('default');
  const [feedback, setFeedback] = useState('');
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const gridRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const { favorites } = useFavorites();
  const { recent, clearRecent } = useRecentTools();
  const isSpecialView = view === 'favorites' || view === 'recent';

  const announceFavorite = (message: string) => {
    clearTimeout(feedbackTimer.current);
    setFeedback(message);
    feedbackTimer.current = setTimeout(() => setFeedback(''), 1800);
  };
  useEffect(() => () => clearTimeout(feedbackTimer.current), []);

  useEffect(() => {
    const focus = () => searchRef.current?.focus();
    const keyDown = (event: KeyboardEvent) => {
      if (event.isComposing || event.defaultPrevented) return;
      const target = event.target as HTMLElement;
      const editing =
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable;
      if (event.key === '/' && !editing) {
        event.preventDefault();
        focus();
      }
      if (event.key === 'Escape') searchRef.current?.blur();
    };
    window.addEventListener('keydown', keyDown);
    window.addEventListener('qingxia:focus-search', focus);
    if (params.get('search')) focus();
    return () => {
      window.removeEventListener('keydown', keyDown);
      window.removeEventListener('qingxia:focus-search', focus);
    };
  }, [params]);

  const availableCategories = categories.filter((item) =>
    tools.some((tool) => tool.category === item.id),
  );

  const filtered = useMemo(() => {
    const words = search.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
    let list = tools.filter(
      (tool) =>
        (category === 'all' || tool.category === category) &&
        (view !== 'favorites' || favorites.includes(tool.id)) &&
        (view !== 'recent' || recent.includes(tool.id)) &&
        words.every((word) =>
          `${tool.name} ${tool.description} ${tool.keywords.join(' ')}`
            .toLocaleLowerCase()
            .includes(word),
        ),
    );
    if (view === 'recent')
      list = [...list].sort((a, b) => recent.indexOf(a.id) - recent.indexOf(b.id));
    if (sort === 'default' && view !== 'recent')
      list = [...list].sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
    if (sort === 'name') list = [...list].sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
    return list;
  }, [category, favorites, recent, search, sort, view]);

  const setCategory = (id: string) => {
    const next = new URLSearchParams(params);
    if (id === 'all') next.delete('category');
    else next.set('category', id);
    next.delete('search');
    setParams(next);
  };

  const selectedLabel = categories.find((item) => item.id === category)?.label;

  const revealTools = () =>
    document.getElementById('tool-collection')?.scrollIntoView({
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      block: 'start',
    });

  useEffect(() => {
    if (hash !== '#tool-collection') return;
    const frame = requestAnimationFrame(revealTools);
    return () => cancelAnimationFrame(frame);
  }, [hash, locationKey]);

  const searchBox = (
    <div className="search-container candy-search-bar">
      <Search size={18} strokeWidth={2.4} />
      <input
        ref={searchRef}
        aria-label="搜索工具"
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.nativeEvent.isComposing) revealTools();
        }}
        placeholder="搜一下想办的小事，如 PDF、压缩、转盘…"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {search ? (
        <button
          type="button"
          className="icon-button"
          aria-label="清空搜索"
          onClick={() => setSearch('')}
        >
          <X size={15} />
        </button>
      ) : (
        <button type="button" className="candy-search-go" onClick={revealTools}>
          逛一逛
        </button>
      )}
    </div>
  );

  return (
    <div className="home-page chroma-home">
      {!isSpecialView && (
        <section className="hero-section gacha-studio-hero" data-hero>
          {/* Original Multi-Stop Gradient Silk Ribbons SVG */}
          <svg
            className="hero-ribbon-bg"
            viewBox="0 0 1200 520"
            fill="none"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="ribbonWarm" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#ff477e" stopOpacity="0.22" />
                <stop offset="50%" stopColor="#ff9e00" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#facc15" stopOpacity="0.12" />
              </linearGradient>
              <linearGradient id="ribbonCool" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#00c49a" stopOpacity="0.2" />
                <stop offset="50%" stopColor="#38bdf8" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#a855f7" stopOpacity="0.16" />
              </linearGradient>
            </defs>
            <path
              d="M-60 410 C 220 260, 480 480, 780 310 C 980 200, 1120 280, 1280 140 L 1280 540 L -60 540 Z"
              fill="url(#ribbonWarm)"
            />
            <path
              d="M-40 120 C 260 240, 560 40, 860 190 C 1030 275, 1140 160, 1260 90 L 1260 -40 L -40 -40 Z"
              fill="url(#ribbonCool)"
            />
          </svg>

          <div className="gacha-hero-left">
            <span className="washi-tape-tag">
              <Sparkles size={13} />
              QINGXIA · 轻匣 {tools.length} 款免费工具
            </span>
            <h1 className="gacha-hero-title">
              把日常小事，
              <br />
              <span className="candy-grad-text">轻轻解决。</span>
            </h1>
            <p className="gacha-hero-desc">
              把图片、PDF、音视频、文本与趣味小工具收进一只彩色文具匣。无广告、不上传文件，打开就能轻盈搞定。
            </p>
            {searchBox}
            <div className="scenario-stickies" aria-label="热门场景直达">
              <span className="scenario-label">直达：</span>
              {QUICK_SCENARIOS.map((item) => (
                <Link
                  key={item.id}
                  to={`/tool/${item.id}`}
                  className={`scenario-note category-${item.category}`}
                >
                  <span>{item.label}</span>
                  <ArrowUpRight size={13} />
                </Link>
              ))}
            </div>
          </div>

          <div className="gacha-hero-right">
            <Suspense fallback={<div className="scene-loading" aria-hidden="true" />}>
              <BreathingBox />
            </Suspense>
          </div>
        </section>
      )}

      {isSpecialView && (
        <section className="collection-hero">
          <div className="collection-hero-icon">
            {view === 'favorites' ? <Heart size={26} /> : <History size={26} />}
          </div>
          <div>
            <h1>{view === 'favorites' ? '我的收藏' : '最近使用'}</h1>
            <p>
              {view === 'favorites' ? '常用工具都收在这里。' : '从上次打开的工具继续。'}
              记录仅保存在当前浏览器。
            </p>
          </div>
        </section>
      )}

      <section className="tool-collection" id="tool-collection" aria-label="工具列表">
        {isSpecialView && searchBox}
        <div className="collection-controls">
          <div className="category-tabs" role="group" aria-label="按分类筛选">
            <span className="category-tabs-label">分类：</span>
            <button
              type="button"
              className={category === 'all' ? 'selected' : ''}
              aria-pressed={category === 'all'}
              onClick={() => setCategory('all')}
            >
              全部<span>{tools.length}</span>
            </button>
            {availableCategories.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`category-${item.id} ${category === item.id ? 'selected' : ''}`}
                aria-pressed={category === item.id}
                onClick={() => setCategory(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="collection-meta-bar">
            <span className="collection-count-pill">
              <span className="collection-count-dot" aria-hidden="true" />
              {view === 'favorites'
                ? '已收藏'
                : view === 'recent'
                  ? '最近使用'
                  : selectedLabel || '全部工具'}{' '}
              · {filtered.length} / {tools.length}
            </span>
            <div className="sort-segmented" role="group" aria-label="排序方式">
              <button
                type="button"
                className={sort === 'default' ? 'is-active' : ''}
                aria-pressed={sort === 'default'}
                onClick={() => setSort('default')}
              >
                默认精选
              </button>
              <button
                type="button"
                className={sort === 'name' ? 'is-active' : ''}
                aria-pressed={sort === 'name'}
                onClick={() => setSort('name')}
              >
                按名称排序
              </button>
            </div>
          </div>
        </div>

        {view === 'recent' && recent.length > 0 && (
          <div className="collection-local-note">
            <span>
              <LockKeyhole size={13} />
              仅存于此浏览器
            </span>
            <button type="button" className="text-button" onClick={clearRecent}>
              清空最近记录
            </button>
          </div>
        )}

        {filtered.length > 0 ? (
          <div className="tool-grid" ref={gridRef}>
            {filtered.map((tool, index) => (
              <ToolCard tool={tool} key={tool.id} index={index} onFavorite={announceFavorite} />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <span className="empty-icon">
              {view === 'favorites' ? <Heart size={30} /> : <Search size={30} />}
            </span>
            <h3>
              {search
                ? '没有找到匹配的工具'
                : view === 'favorites'
                  ? '还没有收藏工具'
                  : view === 'recent'
                    ? '还没有使用记录'
                    : '这个分类暂无工具'}
            </h3>
            <p>
              {search
                ? '试试更短的关键词，例如「图片」「PDF」或「转换」。'
                : view === 'favorites'
                  ? '点击工具卡片上的爱心，即可收藏。'
                  : '可以切换分类，看看其他工具。'}
            </p>
            {isSpecialView && (
              <Link className="button button-secondary" to="/">
                浏览全部工具
                <ArrowRight size={15} />
              </Link>
            )}
          </div>
        )}
      </section>

      {!isSpecialView && (
        <section className="chroma-bento" aria-label="轻匣特色专区">
          <Link to="/reminders" className="bento-card bento-card-warm">
            <div className="bento-top">
              <span className="bento-icon">
                <CalendarClock size={21} strokeWidth={2.2} />
              </span>
              <span className="bento-tag">REMINDERS</span>
            </div>
            <div>
              <h3>纪念日与定时贺卡</h3>
              <p>提前写好祝福或备忘，约好未来的某一天准时寄出，不错过每个值得纪念的日子。</p>
            </div>
            <span className="bento-cta">
              写张贺卡 <ArrowUpRight size={14} />
            </span>
          </Link>

          <Link to="/wall" className="bento-card bento-card-aurora">
            <div className="bento-top">
              <span className="bento-icon">
                <MessagesSquare size={21} strokeWidth={2.2} />
              </span>
              <span className="bento-tag">COMMUNITY</span>
            </div>
            <div>
              <h3>轻匣留言墙</h3>
              <p>想要什么新工具？或者只是路过想留下一句好心情？欢迎来留言墙贴张便利贴。</p>
            </div>
            <span className="bento-cta">
              去逛留言墙 <ArrowUpRight size={14} />
            </span>
          </Link>

          <Link to="/gifs" className="bento-card bento-card-ocean">
            <div className="bento-top">
              <span className="bento-icon">
                <ImagePlay size={21} strokeWidth={2.2} />
              </span>
              <span className="bento-tag">GALLERY</span>
            </div>
            <div>
              <h3>GIF 表情包广场</h3>
              <p>免登录即可随心浏览与收藏可爱动图，也可以前往工具下载页获取更多离线小工具。</p>
            </div>
            <span className="bento-cta">
              逛表情包 <ArrowUpRight size={14} />
            </span>
          </Link>
        </section>
      )}

      <section className="home-privacy-banner">
        <span className="privacy-banner-icon">
          <ShieldCheck size={24} strokeWidth={2.2} />
        </span>
        <div>
          <h3>你的文件，始终留在自己的设备上</h3>
          <p>图片、PDF、音视频等本地工具均在浏览器内完成运算，文件与输入内容不会上传。</p>
        </div>
        <Link to="/privacy">
          查看隐私说明
          <ArrowUpRight size={15} />
        </Link>
        <div className="banner-decoration" aria-hidden="true">
          <LockKeyhole size={80} />
        </div>
      </section>

      <div className="favorite-feedback" role="status" aria-live="polite">
        {feedback}
      </div>

      <div className="home-endnote">
        <Sparkles size={14} />
        <span>
          为每一个日常，留一点轻松 · <Link to={DOWNLOADS_PATH}>工具下载</Link>
        </span>
      </div>
    </div>
  );
}
