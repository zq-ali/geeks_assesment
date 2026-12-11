import { useEffect, useState } from 'react'

type Edit = {
  id: string
  wiki: string
  title: string
  user: string
  comment: string
  timestamp: number
  bot: boolean
  byteDelta: number | null
  flag: string | null
}

type Snapshot = {
  source: string
  editsPerMinute: number
  topPages: { wiki: string; title: string; count: number; url: string | null }[]
  edits: Edit[]
  wikis: string[]
  summary: string | null
  aiStatus: 'disabled' | 'waiting' | 'ready' | 'unavailable'
}

const timeFormat = new Intl.DateTimeFormat(undefined, { timeStyle: 'medium' })
const pulseStatus = {
  disabled: 'AI analysis is off.',
  waiting: 'Waiting for the first analysis.',
  ready: 'Waiting for more edit activity.',
  unavailable: 'OpenAI is temporarily unavailable.',
}

export default function LiveFeed() {
  const [received, setReceived] = useState<{ wiki: string; snapshot: Snapshot }>()
  const [wiki, setWiki] = useState('')
  const [connection, setConnection] = useState('Connecting')
  const snapshot = received?.wiki === wiki ? received.snapshot : undefined

  useEffect(() => {
    let socket: WebSocket
    let retry: number | undefined
    let stopped = false
    let delay = 1000
    const url = new URL('/ws', window.location.href)
    url.protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    if (wiki) url.searchParams.set('wiki', wiki)

    function connect() {
      socket = new WebSocket(url)
      socket.onopen = () => {
        delay = 1000
        setConnection('Connected')
      }
      socket.onmessage = ({ data }) => {
        try {
          setReceived({ wiki, snapshot: JSON.parse(data) })
        } catch {
          socket.close()
        }
      }
      socket.onclose = () => {
        if (stopped) return
        setConnection('Reconnecting')
        retry = window.setTimeout(connect, delay)
        delay = Math.min(delay * 2, 15000)
      }
    }

    connect()
    return () => {
      stopped = true
      window.clearTimeout(retry)
      socket.close()
    }
  }, [wiki])

  const source = connection === 'Connected' ? snapshot?.source ?? 'connecting' : connection
  const maxCount = snapshot?.topPages[0]?.count ?? 1

  return (
    <main>
      <header>
        <div><h1>WikiPulse</h1><p>Wikimedia edit activity</p></div>
        <span className="status" role="status">{source}</span>
      </header>
      <div className="toolbar">
        <label htmlFor="wiki">Wiki</label>
        <select id="wiki" value={wiki} onChange={(event) => setWiki(event.target.value)}>
          <option value="">All wikis</option>
          {received?.snapshot.wikis.map((name) => <option key={name}>{name}</option>)}
        </select>
      </div>
      <div className="overview">
        <section className="panel">
          <h2>Edits per minute</h2>
          <strong className="metric">{snapshot?.editsPerMinute.toLocaleString() ?? '—'}</strong>
        </section>
        <section className="panel pulse">
          <h2>AI pulse <span>All wikis</span></h2>
          <p>{snapshot?.aiStatus === 'unavailable' && snapshot.summary && 'Last available summary. '}{snapshot?.summary ?? (snapshot ? pulseStatus[snapshot.aiStatus] : 'Waiting for the dashboard.')}</p>
        </section>
      </div>
      <div className="details">
        <section className="panel">
          <h2>Top pages <span>Last 5 minutes</span></h2>
          <ol className="ranking">
            {snapshot?.topPages.map(({ wiki: project, title, count, url }) => (
              <li key={JSON.stringify([project, title])}>
                <div className="page">
                  <strong>{url ? <a href={url} target="_blank" rel="noopener noreferrer">{title}</a> : title}</strong>
                  <small>{project}</small>
                </div>
                <span>{count}</span>
                <div className="bar" aria-hidden="true"><div style={{ width: `${100 * count / maxCount}%` }} /></div>
              </li>
            ))}
          </ol>
          {!snapshot?.topPages.length && <p className="empty">No pages in this window.</p>}
        </section>
        <section className="panel">
          <h2>Recent edits</h2>
          <ul className="feed">
            {snapshot?.edits.map((edit) => (
              <li key={edit.id}>
                <div className="edit-heading">
                  <strong>{edit.title}</strong>
                  <time dateTime={new Date(edit.timestamp * 1000).toISOString()}>{timeFormat.format(edit.timestamp * 1000)}</time>
                </div>
                <small>{edit.wiki} · {edit.user}{edit.bot ? ' · bot' : ''}</small>
                {edit.comment && <p>{edit.comment}</p>}
                {edit.flag && <p className="flag"><strong>Possible vandalism.</strong> {edit.flag}</p>}
              </li>
            ))}
          </ul>
          {!snapshot?.edits.length && <p className="empty">No edits in this window.</p>}
        </section>
      </div>
    </main>
  )
}
