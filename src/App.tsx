import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react'
import { AudioPlayer } from './components/AudioPlayer'
import { DiscordCard } from './components/DiscordCard'
import {
  DiscordIcon,
  EarlyBadgeIcon,
  EyeIcon,
  GitHubIcon,
} from './components/Icons'
import { StatueScene } from './components/StatueScene'
import { ABOUT_ME, PROFILE, SKILLS, SOCIAL_LINKS } from './data/profile'

const SITE_VARS = {
  '--bg': '#050303',
  '--text': '#f6eeee',
  '--muted': '#b9a5a5',
  '--accent': '#e8141f',
  '--border': '#5a2226',
  '--on-accent': '#ffffff',
  '--head': 'var(--font-blackletter), Georgia, serif',
  '--body': 'var(--font-geist), sans-serif',
  '--hs': '1',
  '--ns': '1',
  '--bw': '400',
  '--hw': '400',
  '--ls': '-0.03em',
  '--hst': 'normal',
  '--bst': 'normal',
  '--fs': '15px',
  '--lh': '1.6',
  '--sp': '1',
  '--dim': '0',
  '--g1': '#3d0509',
  '--g2': '#050303',
  '--ga': '180deg',
  '--blur': '0px',
  '--pos': 'center',
  '--ps': '28px',
  '--po': '0.4',
  '--co': '45%',
  '--cb': '18px',
  '--cr': '20px',
  '--cw': '560px',
  '--mo': '1',
  '--dp': '0.7',
  '--th': '16px',
  '--as': '100px',
  '--ar': '50%',
  '--screen': '100svh',
  '--beat': '1.000',
  '--sx': '0',
  '--sy': '0',
} as CSSProperties

export function App() {
  const siteRef = useRef<HTMLDivElement>(null)
  const pointerRef = useRef({ x: 0, y: 0 })
  const beatRef = useRef(0)
  const auraRef = useRef<HTMLDivElement>(null)
  const progressRef = useRef<HTMLDivElement>(null)
  const bgTitleRef = useRef<HTMLDivElement>(null)
  const [hasRotated, setHasRotated] = useState(false)
  const handleStatueInteract = useCallback(() => setHasRotated(true), [])

  // Track scroll progress bar + background title parallax fade + section reveal observer
  useEffect(() => {
    const updateScrollBar = () => {
      const vh = window.innerHeight || 1
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - vh)
      const pct = Math.max(0, Math.min(1, window.scrollY / maxScroll))
      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${pct.toFixed(4)})`
      }
      if (bgTitleRef.current) {
        const heroExit = Math.max(0, Math.min(1, window.scrollY / (vh * 0.85)))
        const y = heroExit * vh * 0.28
        const s = 1 + heroExit * 0.24
        const o = Math.max(0, 1 - heroExit * 1.25)
        bgTitleRef.current.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0) scale(${s.toFixed(3)})`
        bgTitleRef.current.style.opacity = o.toFixed(3)
      }
    }
    updateScrollBar()
    window.addEventListener('scroll', updateScrollBar, { passive: true })
    window.addEventListener('resize', updateScrollBar, { passive: true })

    const sections = document.querySelectorAll('.c-stage > section')
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in-view')
          }
        })
      },
      { threshold: 0.18 }
    )
    sections.forEach((s) => observer.observe(s))

    return () => {
      window.removeEventListener('scroll', updateScrollBar)
      window.removeEventListener('resize', updateScrollBar)
      observer.disconnect()
    }
  }, [])

  // Track pointer position for parallax (--sx, --sy) and smooth cursor glow aura
  useEffect(() => {
    let rafId = 0
    let targetX = 0
    let targetY = 0
    let curX = 0
    let curY = 0
    let auraTargetX = window.innerWidth / 2
    let auraTargetY = window.innerHeight / 2
    let auraX = auraTargetX
    let auraY = auraTargetY

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      const w = window.innerWidth || 1
      const h = window.innerHeight || 1
      targetX = Math.max(-1, Math.min(1, (e.clientX / w) * 2 - 1))
      targetY = Math.max(-1, Math.min(1, (e.clientY / h) * 2 - 1))
      auraTargetX = e.clientX
      auraTargetY = e.clientY
      pointerRef.current.x = targetX
      pointerRef.current.y = targetY
    }

    const onLeave = () => {
      targetX = 0
      targetY = 0
      pointerRef.current.x = 0
      pointerRef.current.y = 0
    }

    let lastSx = 999
    let lastSy = 999
    let lastAuraX = -999
    let lastAuraY = -999

    const tick = () => {
      rafId = requestAnimationFrame(tick)
      curX += (targetX - curX) * 0.09
      curY += (targetY - curY) * 0.09
      auraX += (auraTargetX - auraX) * 0.12
      auraY += (auraTargetY - auraY) * 0.12

      // Skip DOM style mutations when idle so Chromium does NOT recalc styles every frame
      if (siteRef.current && (Math.abs(curX - lastSx) > 0.002 || Math.abs(curY - lastSy) > 0.002)) {
        lastSx = curX
        lastSy = curY
        siteRef.current.style.setProperty('--sx', curX.toFixed(3))
        siteRef.current.style.setProperty('--sy', curY.toFixed(3))
      }
      if (auraRef.current && (Math.abs(auraX - lastAuraX) > 0.5 || Math.abs(auraY - lastAuraY) > 0.5)) {
        lastAuraX = auraX
        lastAuraY = auraY
        auraRef.current.style.transform = `translate3d(${(auraX - 180).toFixed(1)}px, ${(auraY - 180).toFixed(1)}px, 0)`
      }
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('pointerleave', onLeave, { passive: true })
    rafId = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerleave', onLeave)
    }
  }, [])

  return (
    <>
      <main>
        <div
          ref={siteRef}
          className="site t-poster"
          style={SITE_VARS}
          data-mode="live"
          data-align="left"
          data-hover="none"
          data-entrance="rise"
          data-cursor="none"
          data-case="none"
        >
          <div className="s-scroll-track" aria-hidden="true">
            <div ref={progressRef} className="s-scroll-bar" />
          </div>
          <div ref={auraRef} className="s-cursor-aura" aria-hidden="true" />
          <div className="s-back" aria-hidden="true">
            <div className="s-back-in" data-type="world" data-parallax="true">
              <div className="s-backdrop-glow" />
              <div className="s-blood-mist" />
              <div className="s-blood-grain" />
              <div className="s-blood-drips">
                <i /><i /><i /><i /><i /><i /><i /><i /><i /><i />
              </div>
              <div
                ref={bgTitleRef}
                className="s-behind-title"
                style={{ '--len': PROFILE.name.length } as CSSProperties}
              >
                <span className="s-behind-text">{PROFILE.name}</span>
              </div>
              <StatueScene
                beatRef={beatRef}
                pointerRef={pointerRef}
                onInteract={handleStatueInteract}
              />
            </div>
          </div>

          <div className="s-page">
            <div className="c-stage">
              <header
                className="c-card c-main rv"
                data-edit="profile"
                style={{ '--len': PROFILE.name.length } as CSSProperties}
              >
                <div className="c-slab">
                  <div className="c-inside">
                    <div className="c-who">
                      <div className="c-name">
                        <h1 className="s-sr">{PROFILE.name}</h1>
                        <ul className="c-badges" aria-label="Badges">
                          <li data-tip={PROFILE.badge}>
                            <EarlyBadgeIcon />
                          </li>
                        </ul>
                      </div>
                      <p className="c-bio">{PROFILE.bio}</p>
                      <DiscordCard />
                      <ul
                        className="c-buttons"
                        data-edit="links"
                        data-color="text"
                        data-glow="true"
                        data-words="true"
                      >
                        {SOCIAL_LINKS.map((link) => (
                          <li
                            key={link.label}
                            style={{ '--brand': link.brand } as CSSProperties}
                          >
                            <a
                              className="hv"
                              title={link.label}
                              href={link.href}
                              target="_blank"
                              rel="me noopener noreferrer"
                              data-track="link_click"
                              data-target={link.label}
                            >
                              {link.icon === 'discord' ? <DiscordIcon /> : <GitHubIcon />}
                              <span>{link.label}</span>
                            </a>
                          </li>
                        ))}
                      </ul>
                      <div className="c-foot">
                        <p className="s-views" data-views="true">
                          <EyeIcon />
                          {PROFILE.initialViews}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </header>

              <section
                className="c-card c-k-about rv"
                data-edit="section:00000000-0000-4000-8000-000000000020"
              >
                <div className="c-slab">
                  <div className="c-inside">
                    <h2>{ABOUT_ME.heading}</h2>
                    <div className="s-prose">
                      {ABOUT_ME.paragraphs.map((text, idx) => (
                        <p key={idx}>{text}</p>
                      ))}
                    </div>
                  </div>
                </div>
              </section>

              <section
                className="c-card c-k-list rv"
                data-edit="section:00000000-0000-4000-8000-000000000021"
              >
                <div className="c-slab">
                  <div className="c-inside">
                    <h2>What I do</h2>
                    <dl className="s-list">
                      {SKILLS.map((skill) => (
                        <div key={skill.label}>
                          <dt>{skill.label}</dt>
                          <dd>{skill.detail || ''}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                </div>
              </section>
            </div>
          </div>

          <AudioPlayer beatRef={beatRef} siteRef={siteRef} />
          <div
            className="s-rotate-hint"
            data-hidden={hasRotated ? 'true' : undefined}
            aria-hidden="true"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12a9 9 0 0 1-9 9 9 9 0 0 1-7.8-4.5" />
              <path d="M3 12a9 9 0 0 1 9-9 9 9 0 0 1 7.8 4.5" />
              <path d="m17 7.5 3 0 0-3" />
              <path d="m7 16.5-3 0 0 3" />
            </svg>
            <span>Drag to rotate 360°</span>
          </div>
        </div>
      </main>

      <footer className="site-footer">
        <a href={PROFILE.footerUrl} target="_blank" rel="noopener noreferrer">
          Made By SamXRizz ✞
        </a>
        <a href={PROFILE.reportUrl} target="_blank" rel="nofollow noopener noreferrer">
          Report
        </a>
      </footer>
    </>
  )
}
