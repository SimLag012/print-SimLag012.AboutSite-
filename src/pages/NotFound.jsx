import { useI18n } from '../i18n'

export default function NotFound() {
  const { t, to } = useI18n()
  return (
    <section className="wrap project-header">
      <h1>{t.notFound.title}</h1>
      <div className="text">
        <p className="lead">{t.notFound.text}</p>
        <ul className="links">
          <li><a href={to('/')}>{t.notFound.home}</a></li>
          <li><a href={to('/#work')}>{t.notFound.work}</a></li>
        </ul>
      </div>
    </section>
  )
}
