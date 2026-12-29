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

interface LanyardActivity {
  type: number
  name: string
  details?: string
  state?: string
  application_id?: string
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
}

interface LanyardData {
  discord_user?: LanyardDiscordUser
  discord_status?: string
  activities?: LanyardActivity[]
  listening_to_spotify?: boolean
  spotify?: LanyardSpotify | null
}

interface RichActivity {
  name: string
  details?: string
  state?: string
  largeImage?: string
  smallImage?: string
}

interface PresenceState {
  status: PresenceStatus
  displayName: string
  avatar: string
  activity?: RichActivity
}

const STATUS_LABELS: Record<PresenceStatus, string> = {
  online: 'Online',
  idle: 'Idle',
  dnd: 'Do not disturb',
  offline: 'Offline',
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

  let activity: RichActivity | undefined
  if (data.listening_to_spotify && data.spotify) {
    activity = {
      name: 'Spotify',
      details: data.spotify.song,
      state: data.spotify.artist,
      largeImage: data.spotify.album_art_url,
    }
  } else if (data.activities && data.activities.length > 0) {
    const primary = data.activities.find((a) => a.type !== 4) || data.activities[0]
    if (primary) {
      activity = {
        name: primary.type === 4 ? primary.state || primary.name : primary.name,
        details: primary.type === 4 ? undefined : primary.details,
        state: primary.type === 4 ? undefined : primary.state,
        largeImage: resolveActivityImage(primary.assets?.large_image, primary.application_id),
        smallImage: resolveActivityImage(primary.assets?.small_image, primary.application_id),
      }
    }
  }

  return { status, displayName, avatar, activity }
}

export function DiscordCard() {
  const userId = PROFILE.discordUserId
  const [presence, setPresence] = useState<PresenceState>({
    status: 'offline',
    displayName: PROFILE.name,
    avatar: getDefaultDiscordAvatar(userId),
  })

  useEffect(() => {
    let active = true
    let ws: WebSocket | null = null
    let heartbeatTimer: number | undefined
    let reconnectTimer: number | undefined

    // 1. Initial REST fetch for instant status & avatar paint
    const fetchInitial = async () => {
      try {
        const res = await fetch(`https://api.lanyard.rest/v1/users/${userId}`)
        if (!res.ok) return
        const json = await res.json()
        if (active && json?.success && json?.data) {
          setPresence(parseLanyardData(json.data as LanyardData))
        }
      } catch {
        // Keep graceful offline fallback if network is unavailable
      }
    }

    // 2. Real-time WebSocket updates via Lanyard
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
            // Subscribe to this Discord user ID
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
            const payload = msg.t === 'INIT_STATE' ? (msg.d[userId] ?? msg.d) : msg.d
            if (payload && (payload.discord_user || payload.discord_status)) {
              setPresence(parseLanyardData(payload as LanyardData))
            }
          }
        } catch {
          // Ignore malformed payloads
        }
      }

      ws.onclose = () => {
        window.clearInterval(heartbeatTimer)
        if (active) {
          reconnectTimer = window.setTimeout(connectWs, 5000)
        }
      }

      ws.onerror = () => {
        ws?.close()
      }
    }

    fetchInitial()
    connectWs()

    return () => {
      active = false
      window.clearInterval(heartbeatTimer)
      window.clearTimeout(reconnectTimer)
      ws?.close()
    }
  }, [userId])

  const statusText = STATUS_LABELS[presence.status]
  const subLabel =
    presence.status !== 'offline' && presence.activity?.name
      ? `${statusText} · ${presence.activity.name}`
      : statusText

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
          <span>{subLabel}</span>
        </p>
      </div>
      {presence.activity?.details && (
        <div className="c-rpc">
          {presence.activity.largeImage && (
            <div className="c-rpc-art">
              <img src={presence.activity.largeImage} alt="" />
              {presence.activity.smallImage && (
                <img src={presence.activity.smallImage} alt="" />
              )}
            </div>
          )}
          <p>
            <b>{presence.activity.name}</b>
            <span>{presence.activity.details}</span>
            {presence.activity.state && <span>{presence.activity.state}</span>}
          </p>
        </div>
      )}
    </a>
  )
}
