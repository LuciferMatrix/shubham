import { useEffect, useState } from 'react'
import { PROFILE } from '../data/profile'

type PresenceStatus = 'online' | 'idle' | 'dnd' | 'offline'

interface LanyardDiscordUser {
  id: string
  username: string
  global_name?: string | null
  display_name?: string | null
  avatar?: string | null
  discriminator?: string
}

interface LanyardTimestamps {
  start?: number
  end?: number
}

interface LanyardEmoji {
  id?: string
  name: string
  animated?: boolean
}

interface LanyardActivity {
  type: number
  name: string
  details?: string
  state?: string
  application_id?: string
  timestamps?: LanyardTimestamps
  emoji?: LanyardEmoji
  assets?: {
    large_image?: string
    small_image?: string
  }
}

interface LanyardSpotify {
  song: string
  artist: string
  album: string
  album_art_url?: string
  timestamps?: LanyardTimestamps
}

interface LanyardData {
  discord_user?: LanyardDiscordUser
  discord_status?: string
  activities?: LanyardActivity[]
  listening_to_spotify?: boolean
  spotify?: LanyardSpotify | null
}

interface RichActivity {
  kind: 'spotify' | 'game' | 'stream' | 'listen' | 'watch' | 'compete'
  label: string
  name: string
  details?: string
  state?: string
  largeImage?: string
  smallImage?: string
  timestamps?: LanyardTimestamps
}

interface CustomStatus {
  text: string
  emojiUrl?: string
  emojiName?: string
}

interface PresenceState {
  status: PresenceStatus
  displayName: string
  username?: string
  avatar: string
  activity?: RichActivity
  customStatus?: CustomStatus
}

const STATUS_LABELS: Record<PresenceStatus, string> = {
  online: 'Online',
  idle: 'Idle',
  dnd: 'Do not disturb',
  offline: 'Offline',
}

function formatMs(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000))
  const hrs = Math.floor(totalSec / 3600)
  const mins = Math.floor((totalSec % 3600) / 60)
  const secs = totalSec % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${mins}:${pad(secs)}`
}

function getDefaultDiscordAvatar(userId: string): string {
  try {
    const idx = Number((BigInt(userId) >> 22n) % 6n)
    return `https://cdn.discordapp.com/embed/avatars/${idx}.png`
  } catch {
    return PROFILE.discordAvatar
  }
}

function resolveDiscordAvatar(user?: LanyardDiscordUser): string {
  if (!user) return getDefaultDiscordAvatar(PROFILE.discordUserId)
  if (user.avatar) {
    const ext = user.avatar.startsWith('a_') ? 'gif' : 'webp'
    return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${ext}?size=128`
  }
  return getDefaultDiscordAvatar(user.id)
}

function resolveActivityImage(asset?: string, appId?: string): string | undefined {
  if (!asset) return undefined
  if (asset.startsWith('mp:external/')) {
    const idx = asset.indexOf('/https/')
    if (idx !== -1) return `https://${asset.slice(idx + 7)}`
    const httpIdx = asset.indexOf('/http/')
    if (httpIdx !== -1) return `http://${asset.slice(httpIdx + 6)}`
  }
  if (asset.startsWith('spotify:')) {
    return `https://i.scdn.co/image/${asset.slice('spotify:'.length)}`
  }
  if (appId) {
    return `https://cdn.discordapp.com/app-assets/${appId}/${asset}.png`
  }
  return undefined
}

function parseActivityMeta(type: number): { kind: RichActivity['kind']; label: string } {
  switch (type) {
    case 1:
      return { kind: 'stream', label: 'Streaming' }
    case 2:
      return { kind: 'listen', label: 'Listening to' }
    case 3:
      return { kind: 'watch', label: 'Watching' }
    case 5:
      return { kind: 'compete', label: 'Competing in' }
    default:
      return { kind: 'game', label: 'Playing' }
  }
}

function parseLanyardData(data: LanyardData): PresenceState {
  const rawStatus = String(data.discord_status || 'offline').toLowerCase()
  const status: PresenceStatus =
    rawStatus === 'online' || rawStatus === 'idle' || rawStatus === 'dnd'
      ? rawStatus
      : 'offline'

  const user = data.discord_user
  const displayName =
    user?.global_name || user?.display_name || user?.username || PROFILE.name
  const avatar = resolveDiscordAvatar(user)

  let customStatus: CustomStatus | undefined
  const customAct = data.activities?.find((a) => a.type === 4)
  if (customAct && (customAct.state || customAct.emoji)) {
    const emoji = customAct.emoji
    customStatus = {
      text: customAct.state || '',
      emojiUrl: emoji?.id
        ? `https://cdn.discordapp.com/emojis/${emoji.id}.${emoji.animated ? 'gif' : 'webp'}?size=44`
        : undefined,
      emojiName: emoji && !emoji.id ? emoji.name : undefined,
    }
  }

  let activity: RichActivity | undefined
  if (data.listening_to_spotify && data.spotify) {
    activity = {
      kind: 'spotify',
      label: 'Listening to Spotify',
      name: data.spotify.song,
      details: data.spotify.artist,
      state: data.spotify.album,
      largeImage: data.spotify.album_art_url,
      timestamps: data.spotify.timestamps,
    }
  } else if (data.activities && data.activities.length > 0) {
    const primary = data.activities.find((a) => a.type !== 4)
    if (primary) {
      const meta = parseActivityMeta(primary.type)
      activity = {
        kind: meta.kind,
        label: meta.label,
        name: primary.name,
        details: primary.details,
        state: primary.state,
        largeImage: resolveActivityImage(primary.assets?.large_image, primary.application_id),
        smallImage: resolveActivityImage(primary.assets?.small_image, primary.application_id),
        timestamps: primary.timestamps,
      }
    }
  }

  return { status, displayName, username: user?.username, avatar, activity, customStatus }
}

function ActivityFallbackIcon({ kind }: { kind: RichActivity['kind'] }) {
  if (kind === 'spotify' || kind === 'listen') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 3a9 9 0 0 0-9 9v5a3 3 0 0 0 3 3h2v-7H5v-1a7 7 0 0 1 14 0v1h-3v7h2a3 3 0 0 0 3-3v-5a9 9 0 0 0-9-9Z" />
      </svg>
    )
  }
  if (kind === 'watch') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
        <rect x="2.5" y="5" width="19" height="14" rx="2.5" />
        <path d="m10 9.5 5 2.5-5 2.5Z" fill="currentColor" stroke="none" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2.5" y="6.5" width="19" height="11" rx="4" />
      <path d="M7.5 10.5v3M6 12h3M15.5 11.2h.01M18 12.8h.01" />
    </svg>
  )
}

export function DiscordCard() {
  const userId = PROFILE.discordUserId
  const [presence, setPresence] = useState<PresenceState>({
    status: 'offline',
    displayName: PROFILE.name,
    avatar: getDefaultDiscordAvatar(userId),
  })
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    let active = true
    let ws: WebSocket | null = null
    let heartbeatTimer: number | undefined
    let reconnectTimer: number | undefined
    let pollTimer: number | undefined
    let retryTimer: number | undefined
    let isFetching = false

    const applyLanyard = (payload: unknown) => {
      if (!active || !payload || typeof payload !== 'object') return
      const data = payload as LanyardData
      if (data.discord_user || data.discord_status) {
        setPresence(parseLanyardData(data))
      }
    }

    const fetchPresence = async (retryOnFail = false) => {
      if (!active || isFetching) return
      isFetching = true
      try {
        // Cache-bust so browsers/CDNs never serve a stale offline/empty snapshot
        const res = await fetch(
          `https://api.lanyard.rest/v1/users/${userId}?_=${Date.now()}`,
          { cache: 'no-store' }
        )
        if (!res.ok) {
          if (retryOnFail && active) {
            window.clearTimeout(retryTimer)
            retryTimer = window.setTimeout(() => fetchPresence(false), 3000)
          }
          return
        }
        const json = await res.json()
        if (json?.success && json?.data) {
          applyLanyard(json.data)
        }
      } catch {
        if (retryOnFail && active) {
          window.clearTimeout(retryTimer)
          retryTimer = window.setTimeout(() => fetchPresence(false), 3000)
        }
      } finally {
        isFetching = false
      }
    }

    const connectWs = () => {
      if (!active) return
      try {
        ws = new WebSocket('wss://api.lanyard.rest/socket')
      } catch {
        return
      }

      ws.onmessage = (event) => {
        if (!active) return
        try {
          const msg = JSON.parse(event.data)
          if (msg.op === 1 && msg.d?.heartbeat_interval) {
            ws?.send(JSON.stringify({ op: 2, d: { subscribe_to_id: userId } }))
            window.clearInterval(heartbeatTimer)
            heartbeatTimer = window.setInterval(() => {
              if (ws && ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ op: 3 }))
              }
            }, msg.d.heartbeat_interval)
          } else if (
            msg.op === 0 &&
            (msg.t === 'INIT_STATE' || msg.t === 'PRESENCE_UPDATE') &&
            msg.d
          ) {
            const payload =
              msg.t === 'INIT_STATE' && msg.d[userId] ? msg.d[userId] : msg.d
            applyLanyard(payload)
          }
        } catch {
          // Ignore malformed payloads
        }
      }

      ws.onclose = () => {
        window.clearInterval(heartbeatTimer)
        if (active) {
          reconnectTimer = window.setTimeout(() => {
            fetchPresence(false)
            connectWs()
          }, 4000)
        }
      }

      ws.onerror = () => {
        ws?.close()
      }
    }

    const onVisibilityOrOnline = () => {
      if (!document.hidden) {
        fetchPresence(true)
        if (!ws || ws.readyState === WebSocket.CLOSED) {
          window.clearTimeout(reconnectTimer)
          connectWs()
        }
      }
    }

    // Immediate fetch + real-time WebSocket + 10s REST fallback polling
    fetchPresence(true)
    connectWs()
    pollTimer = window.setInterval(() => {
      if (!document.hidden) fetchPresence(false)
    }, 10000)

    document.addEventListener('visibilitychange', onVisibilityOrOnline)
    window.addEventListener('online', onVisibilityOrOnline)

    return () => {
      active = false
      window.clearInterval(heartbeatTimer)
      window.clearTimeout(reconnectTimer)
      window.clearInterval(pollTimer)
      window.clearTimeout(retryTimer)
      document.removeEventListener('visibilitychange', onVisibilityOrOnline)
      window.removeEventListener('online', onVisibilityOrOnline)
      ws?.close()
    }
  }, [userId])

  // Tick every second only when an active timestamp is displayed
  const hasTimestamps = Boolean(
    presence.activity?.timestamps?.start || presence.activity?.timestamps?.end
  )
  useEffect(() => {
    if (!hasTimestamps) return
    setNow(Date.now())
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [hasTimestamps])

  const statusText = STATUS_LABELS[presence.status]
  const activity = presence.activity
  const customStatus = presence.customStatus

  let progressRatio = 0
  let startLabel = ''
  let endLabel = ''
  let elapsedLabel = ''

  if (activity?.timestamps?.start && activity.timestamps.end) {
    const total = Math.max(1, activity.timestamps.end - activity.timestamps.start)
    const elapsed = Math.max(0, Math.min(total, now - activity.timestamps.start))
    progressRatio = elapsed / total
    startLabel = formatMs(elapsed)
    endLabel = formatMs(total)
  } else if (activity?.timestamps?.start) {
    elapsedLabel = `${formatMs(now - activity.timestamps.start)} elapsed`
  }

  return (
    <a
      className="c-discord"
      data-status={presence.status}
      data-full="true"
      href={`https://discord.com/users/${userId}`}
      target="_blank"
      rel="noopener noreferrer"
      title={`Discord ID: ${userId}`}
    >
      {/* Live activity slot ABOVE the Discord ID row */}
      <div className="c-activity-wrap">
        {activity ? (
          <div className="c-rpc c-rpc-top" data-kind={activity.kind}>
            <div className="c-rpc-head">
              <span className="c-rpc-live" aria-hidden="true">
                {activity.kind === 'spotify' ? (
                  <span className="c-eq">
                    <i />
                    <i />
                    <i />
                  </span>
                ) : (
                  <span className="c-live-dot" />
                )}
              </span>
              <span>{activity.label}</span>
            </div>
            <div className="c-rpc-body">
              <div className="c-rpc-art">
                {activity.largeImage ? (
                  <img src={activity.largeImage} alt="" />
                ) : (
                  <div className="c-rpc-icon">
                    <ActivityFallbackIcon kind={activity.kind} />
                  </div>
                )}
                {activity.smallImage && (
                  <img src={activity.smallImage} alt="" />
                )}
              </div>
              <p>
                <b>{activity.name}</b>
                {activity.details && <span>{activity.details}</span>}
                {activity.state && <span>{activity.state}</span>}
                {startLabel && endLabel ? (
                  <span
                    className="c-bar"
                    style={{ '--at': progressRatio.toFixed(4) } as React.CSSProperties}
                  >
                    <time>{startLabel}</time>
                    <i />
                    <time>{endLabel}</time>
                  </span>
                ) : (
                  elapsedLabel && <span className="c-elapsed">{elapsedLabel}</span>
                )}
              </p>
            </div>
          </div>
        ) : customStatus && (customStatus.text || customStatus.emojiUrl || customStatus.emojiName) ? (
          <div className="c-custom-status">
            {customStatus.emojiUrl && <img src={customStatus.emojiUrl} alt="" />}
            {customStatus.emojiName && <span>{customStatus.emojiName}</span>}
            {customStatus.text && <span className="c-cs-text">{customStatus.text}</span>}
          </div>
        ) : (
          <div className="c-activity-idle">
            <i aria-hidden="true" />
            <span>No live activity</span>
          </div>
        )}
      </div>

      {/* Discord ID row */}
      <div className="c-dc-who">
        <span className="c-dc-face">
          <img
            alt=""
            src={presence.avatar}
            onError={(e) => {
              const fallback = getDefaultDiscordAvatar(userId)
              if (e.currentTarget.src !== fallback) {
                e.currentTarget.src = fallback
              }
            }}
          />
          <i role="img" aria-label={statusText} />
        </span>
        <p>
          <b>{presence.displayName}</b>
          <span>{statusText}</span>
        </p>
      </div>
    </a>
  )
}
