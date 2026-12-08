import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Dices, Sparkles } from 'lucide-react';
import { categories, tools } from '../lib/registry';
import { chooseSceneQuality, sceneIsOverBudget } from '../lib/scene-quality';
import './breathing-box.css';

interface Confetti {
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
  color: string;
  size: number;
  rot: number;
}

const CANDY_COLORS = ['#ff477e', '#ff9e00', '#00c49a', '#3b82f6', '#a855f7', '#facc15'];

export default function BreathingBox() {
  const element = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const burstRef = useRef<() => void>(() => {});
  const [cardIndex, setCardIndex] = useState(0);
  const [flipping, setFlipping] = useState(false);

  const currentTool = tools[cardIndex % tools.length];
  const Icon = currentTool.icon;
  const catLabel =
    categories.find((c) => c.id === currentTool.category)?.label || '精选工具';

  const drawNextCard = () => {
    if (flipping) return;
    setFlipping(true);
    burstRef.current();
    setTimeout(() => {
      setCardIndex((prev) => {
        let next = Math.floor(Math.random() * tools.length);
        if (next === prev) next = (prev + 1) % tools.length;
        return next;
      });
    }, 180);
    setTimeout(() => setFlipping(false), 450);
  };

  useEffect(() => {
    const target = element.current;
    const paint = canvas.current;
    if (!target || !paint) return;
    const root = target;
    const surface = paint;
    const context = surface.getContext('2d', { alpha: true });
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const capabilities = navigator as Navigator & {
      deviceMemory?: number;
      connection?: { saveData?: boolean };
    };
    const interactionArea =
      root.closest<HTMLElement>('.hero-section, .home-hero, [data-hero]') || root.parentElement;

    let width = 1;
    let height = 1;
    let visible = true;
    let stopped = false;
    let animation = 0;
    let lastDraw = 0;
    let lastFrame = 0;
    let clock = 0;
    let renderedFrames = 0;
    let performanceFallback = false;
    let frameWindow: number[] = [];
    let pointerX = 0;
    let pointerY = 0;
    let currentX = 0;
    let currentY = 0;
    let confetti: Confetti[] = [];

    let settings = chooseSceneQuality({
      width: innerWidth,
      pixelRatio: devicePixelRatio,
      reducedMotion: media.matches,
    });

    burstRef.current = () => {
      if (root.dataset.sceneState !== 'running') return;
      const cx = width * 0.5;
      const cy = height * 0.45;
      for (let i = 0; i < 18; i++) {
        const angle = (i / 18) * Math.PI * 2 + Math.random() * 0.35;
        const speed = 0.7 + Math.random() * 1.1;
        confetti.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.5,
          born: clock,
          color: CANDY_COLORS[i % CANDY_COLORS.length],
          size: 3.5 + Math.random() * 3.5,
          rot: Math.random() * Math.PI,
        });
      }
    };

    const draw = (time: number) => {
      if (!context) return;
      const ratio = settings.pixelRatio;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      root.dataset.sceneFrames = String(++renderedFrames);

      const stable = root.dataset.sceneState === 'static';
      const progress = stable ? 0 : time;

      // Ambient floating candy dots around the card deck
      const count = Math.min(10, settings.particles);
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + progress * 0.22;
        const rx = width * 0.42;
        const ry = height * 0.42;
        const x = width * 0.5 + Math.cos(angle) * rx;
        const y = height * 0.5 + Math.sin(angle) * ry;
        const size = 3.2 + (i % 3) * 1.4;
        context.fillStyle = CANDY_COLORS[i % CANDY_COLORS.length];
        context.globalAlpha = 0.55;
        context.beginPath();
        context.arc(x, y, size, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;

      // Card-flip burst confetti particles
      if (!stable && confetti.length > 0) {
        confetti = confetti.filter((c) => time - c.born < 0.85);
        for (const c of confetti) {
          const age = Math.max(0, (time - c.born) / 0.85);
          const x = c.x + c.vx * age * 115;
          const y = c.y + c.vy * age * 115 + age * age * 64;
          context.save();
          context.globalAlpha = 1 - age;
          context.translate(x, y);
          context.rotate(c.rot + age * 6);
          context.fillStyle = c.color;
          context.fillRect(-c.size, -c.size * 0.6, c.size * 2, c.size * 1.2);
          context.restore();
        }
      }
    };

    const cancel = () => {
      if (animation) cancelAnimationFrame(animation);
      animation = 0;
      lastFrame = 0;
      lastDraw = 0;
      frameWindow = [];
    };

    const setTransform = () => {
      root.style.setProperty('--px', `${currentX.toFixed(2)}deg`);
      root.style.setProperty('--py', `${currentY.toFixed(2)}deg`);
    };

    const tick = (now: number) => {
      if (stopped || root.dataset.sceneState !== 'running') return;
      if (lastFrame) frameWindow.push(now - lastFrame);
      lastFrame = now;
      if (frameWindow.length >= 90) {
        if (sceneIsOverBudget(frameWindow)) {
          performanceFallback = true;
          updateState();
          return;
        }
        frameWindow = [];
      }
      if (!lastDraw || now - lastDraw >= 1000 / 30) {
        const elapsed = lastDraw ? Math.min(100, now - lastDraw) : 0;
        clock += elapsed / 1000;
        lastDraw = now;
        currentX += (pointerX - currentX) * 0.12;
        currentY += (pointerY - currentY) * 0.12;
        setTransform();
        draw(clock);
      }
      animation = requestAnimationFrame(tick);
    };

    function updateState() {
      if (stopped) return;
      cancel();
      settings = chooseSceneQuality({
        width: innerWidth,
        pixelRatio: devicePixelRatio,
        cores: capabilities.hardwareConcurrency,
        memory: capabilities.deviceMemory,
        saveData: capabilities.connection?.saveData,
        reducedMotion: media.matches,
      });
      const isStatic = settings.quality === 'static' || performanceFallback || !context;
      root.dataset.sceneMode = isStatic ? 'static' : 'animated';
      root.dataset.sceneQuality = isStatic ? 'static' : settings.quality;
      root.dataset.sceneParticles = String(settings.particles);
      root.dataset.sceneDpr = String(settings.pixelRatio);
      root.dataset.sceneReason = performanceFallback
        ? 'frame-budget'
        : !context
          ? 'canvas-unavailable'
          : settings.reason;
      root.dataset.sceneState = isStatic
        ? 'static'
        : !visible || document.hidden
          ? 'paused'
          : 'running';
      if (isStatic) {
        currentX = currentY = pointerX = pointerY = 0;
        setTransform();
      }
      const ratio = settings.pixelRatio;
      surface.width = Math.round(width * ratio);
      surface.height = Math.round(height * ratio);
      draw(clock);
      if (root.dataset.sceneState === 'running') animation = requestAnimationFrame(tick);
    }

    const resize = () => {
      const bounds = root.getBoundingClientRect();
      width = Math.max(1, bounds.width + 48);
      height = Math.max(1, bounds.height + 48);
      updateState();
    };

    const pointer = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || root.dataset.sceneState !== 'running') return;
      const bounds = root.getBoundingClientRect();
      pointerX =
        Math.max(
          -1,
          Math.min(1, (event.clientX - bounds.left - bounds.width / 2) / (bounds.width / 2)),
        ) * 7;
      pointerY =
        Math.max(
          -1,
          Math.min(1, (event.clientY - bounds.top - bounds.height / 2) / (bounds.height / 2)),
        ) * -6;
    };

    const leave = () => {
      pointerX = pointerY = 0;
    };

    const resizer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    resizer?.observe(root);
    const observer =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            ([entry]) => {
              visible = entry.isIntersecting;
              updateState();
            },
            { threshold: 0.03 },
          )
        : null;
    observer?.observe(root);
    document.addEventListener('visibilitychange', updateState);
    media.addEventListener('change', updateState);
    window.addEventListener('resize', resize, { passive: true });
    interactionArea?.addEventListener('pointermove', pointer, { passive: true });
    interactionArea?.addEventListener('pointerleave', leave);
    resize();

    return () => {
      stopped = true;
      cancel();
      observer?.disconnect();
      resizer?.disconnect();
      document.removeEventListener('visibilitychange', updateState);
      media.removeEventListener('change', updateState);
      window.removeEventListener('resize', resize);
      interactionArea?.removeEventListener('pointermove', pointer);
      interactionArea?.removeEventListener('pointerleave', leave);
      context?.clearRect(0, 0, surface.width, surface.height);
      surface.width = surface.height = 1;
    };
  }, []);

  return (
    <div
      ref={element}
      className="breathing-scene gacha-deck-scene"
      data-scene-state="static"
      data-scene-quality="static"
    >
      <div className="caustic-rainbow-halo" aria-hidden="true" />
      <canvas className="breathing-particles" ref={canvas} aria-hidden="true" />
      <div className="gacha-stack">
        <div className="gacha-back-card gacha-back-1" aria-hidden="true" />
        <div className="gacha-back-card gacha-back-2" aria-hidden="true" />
        <div className={`gacha-front-card category-${currentTool.category} ${flipping ? 'is-flipping' : ''}`}>
          <div className="gacha-card-cover">
            <span className="gacha-cover-badge">
              <Sparkles size={12} />
              今日轻匣盲盒
            </span>
            <span className="gacha-cover-icon">
              <Icon size={26} strokeWidth={2.2} />
            </span>
          </div>
          <div className="gacha-card-content">
            <span className="gacha-card-kicker">{catLabel}</span>
            <h3>{currentTool.name}</h3>
            <p>{currentTool.description}</p>
            <div className="gacha-card-actions">
              <button type="button" className="gacha-shuffle-btn" onClick={drawNextCard}>
                <Dices size={15} />
                <span>摇一摇换一张</span>
              </button>
              <Link to={`/tool/${currentTool.id}`} className="gacha-open-btn">
                <span>立刻打开</span>
                <ArrowUpRight size={14} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
