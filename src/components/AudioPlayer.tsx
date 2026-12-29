import { useEffect, useRef, useState } from 'react'
import { PROFILE } from '../data/profile'
import { VolumeOffIcon, VolumeOnIcon } from './Icons'

interface AudioPlayerProps {
  beatRef: React.MutableRefObject<number>
  siteRef: React.RefObject<HTMLDivElement | null>
}

export function AudioPlayer({ beatRef, siteRef }: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const sourceConnectedRef = useRef(false)
  const [playing, setPlaying] = useState(true)
  const [volume, setVolume] = useState(1)
  const volumeRef = useRef(1)

  const connectAnalyser = () => {
    const audio = audioRef.current
    if (!audio || sourceConnectedRef.current) return
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!AudioCtx) return
      const ctx = new AudioCtx()
      const source = ctx.createMediaElementSource(audio)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 128
      analyser.smoothingTimeConstant = 0.78
      source.connect(analyser)
      analyser.connect(ctx.destination)
      audioCtxRef.current = ctx
      analyserRef.current = analyser
      sourceConnectedRef.current = true
    } catch {
      // AudioContext creation failed or unsupported
    }
  }

  // Attempt autoplay and fall back to unlocking on first user interaction
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.volume = volumeRef.current
    audio.loop = true

    const tryPlay = () => {
      if (!audio) return
      connectAnalyser()
      if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {})
      }
      audio
        .play()
        .then(() => {
          setPlaying(true)
        })
        .catch(() => {
          // Browser blocked unmuted autoplay until user interacts
          setPlaying(false)
        })
    }

    tryPlay()

    const unlock = () => {
      if (audio.paused && volumeRef.current > 0) {
        tryPlay()
      }
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
      window.removeEventListener('touchstart', unlock)
      window.removeEventListener('click', unlock)
    }

    window.addEventListener('pointerdown', unlock, { passive: true, once: true })
    window.addEventListener('keydown', unlock, { passive: true, once: true })
    window.addEventListener('touchstart', unlock, { passive: true, once: true })
    window.addEventListener('click', unlock, { passive: true, once: true })

    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
      window.removeEventListener('touchstart', unlock)
      window.removeEventListener('click', unlock)
    }
  }, [])

  // Beat analysis loop updating beatRef (skip DOM --beat style recalcs to keep PC landscape 60-120fps)
  useEffect(() => {
    let rafId = 0
    const data = new Uint8Array(64)

    const tick = (time: number) => {
      rafId = requestAnimationFrame(tick)
      if (document.hidden) return
      const audio = audioRef.current
      const analyser = analyserRef.current
      let beat = 0

      if (audio && !audio.paused && analyser) {
        analyser.getByteFrequencyData(data)
        let bass = 0
        for (let i = 0; i < 8; i++) {
          bass += data[i]
        }
        bass /= 8 * 255
        beat = Math.max(0, Math.min(1, Math.pow(bass, 1.45) * 1.45))
      } else {
        beat = 0.012 + Math.sin(time * 0.0018) * 0.012
      }

      beatRef.current = beatRef.current * 0.82 + beat * 0.18
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [beatRef, siteRef])

  const handleToggle = () => {
    const audio = audioRef.current
    if (!audio) return
    if (audio.paused || !playing) {
      connectAnalyser()
      if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {})
      }
      if (audio.volume === 0) {
        audio.volume = 1
        setVolume(1)
        volumeRef.current = 1
      }
      audio
        .play()
        .then(() => setPlaying(true))
        .catch(() => {})
    } else {
      audio.pause()
      setPlaying(false)
    }
  }

  const handleVolume = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = parseFloat(e.target.value)
    setVolume(next)
    volumeRef.current = next
    const audio = audioRef.current
    if (!audio) return
    audio.volume = next
    if (next > 0 && audio.paused) {
      connectAnalyser()
      if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {})
      }
      audio
        .play()
        .then(() => setPlaying(true))
        .catch(() => {})
    } else if (next === 0 && !audio.paused) {
      audio.pause()
      setPlaying(false)
    }
  }

  const isOn = playing && volume > 0

  return (
    <div
      className="s-player s-volume"
      role="group"
      aria-label="Music"
      data-on={isOn ? 'true' : undefined}
      style={{ '--vol': `${Math.round(volume * 100)}%` } as React.CSSProperties}
    >
      <audio ref={audioRef} src={PROFILE.audioSrc} preload="metadata" loop />
      <button
        type="button"
        aria-label={isOn ? 'Pause music' : 'Play music'}
        onClick={handleToggle}
      >
        {isOn ? <VolumeOnIcon /> : <VolumeOffIcon />}
      </button>
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        aria-label="Volume"
        value={volume}
        onChange={handleVolume}
      />
    </div>
  )
}
