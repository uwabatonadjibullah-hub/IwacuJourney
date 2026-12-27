import { useSyncExternalStore } from 'react'
import { site } from '../config/journey'
import { loadStore, retryLoading } from '../systems/preload'

interface Props {
  visible: boolean
  onEnter: () => void
  onSkip: () => void
}

/** Where the Enter button will be: how far the loading has come, or a way to try again. */
function Loading() {
  const { phase, percent } = useSyncExternalStore(loadStore.subscribe, loadStore.get)
  const stopped = phase === 'stopped'
  const label = stopped ? site.stoppedLabel : phase === 'preparing' ? site.preparingLabel : site.loadingLabel
  return (
    <div className="loading">
      <p className="loadingLabel" role="status">{label}</p>
      {stopped ? (
        <button className="enterButton" type="button" onClick={retryLoading}>{site.retryLabel}</button>
      ) : (
        <>
          <div className="loadingBar" role="progressbar" aria-label={site.loadingLabel} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
            <span style={{ transform: `scaleX(${percent / 100})` }} />
          </div>
          <p className="loadingPercent" aria-hidden="true">{percent}%</p>
        </>
      )}
      <p className="scrollHint">{stopped ? site.stoppedNote : site.loadingNote}</p>
    </div>
  )
}

/** Chapter 1. Black screen, title, loading line, then the Enter button and scroll hint. Silent until Enter is pressed. */
export default function EnterScreen({ visible, onEnter, onSkip }: Props) {
  const ready = useSyncExternalStore(loadStore.subscribe, () => loadStore.get().phase === 'ready')
  return (
    <section className={visible ? 'enterScreen' : 'enterScreen isHidden'} aria-hidden={!visible}>
      <div className="enterInner">
        <p className="chapterNumber">01</p>
        <h1 className="siteTitle">{site.title}</h1>
        <p className="tagline">{site.tagline}</p>
        <div className="enterStart">
          {ready ? (
            <div className="enterReady">
              <button className="enterButton" type="button" onClick={onEnter} tabIndex={visible ? 0 : -1}>
                {site.enterLabel}
              </button>
              <p className="scrollHint">{site.scrollHint}</p>
            </div>
          ) : <Loading />}
        </div>
      </div>
      {ready && (
        <button className="skipIntro" type="button" onClick={onSkip} tabIndex={visible ? 0 : -1}>
          {site.skipIntroLabel}
        </button>
      )}
    </section>
  )
}
