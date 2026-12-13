import { site } from '../config/journey'

interface Props {
  visible: boolean
  onEnter: () => void
  onSkip: () => void
}

/** Chapter 1. Black screen, title, Enter button, scroll hint. Silent until Enter is pressed. */
export default function EnterScreen({ visible, onEnter, onSkip }: Props) {
  return (
    <section className={visible ? 'enterScreen' : 'enterScreen isHidden'} aria-hidden={!visible}>
      <div className="enterInner">
        <p className="chapterNumber">01</p>
        <h1 className="siteTitle">{site.title}</h1>
        <p className="tagline">{site.tagline}</p>
        <button className="enterButton" type="button" onClick={onEnter} tabIndex={visible ? 0 : -1}>
          {site.enterLabel}
        </button>
        <p className="scrollHint">{site.scrollHint}</p>
      </div>
      <button className="skipIntro" type="button" onClick={onSkip} tabIndex={visible ? 0 : -1}>
        {site.skipIntroLabel}
      </button>
    </section>
  )
}
