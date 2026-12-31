import { ORIGIN, SITE } from '../data/site'
import { LOCALES, localPath } from '../i18n/locales'

const ogLocale = (code) => LOCALES[code].tag.replace('-', '_')

export default function Head({ i18n: { locale, t }, route: { path, url, title, description, noindex } }) {
  const codes = Object.keys(LOCALES)
  return (
    <>
      <title>{title}</title>
      <meta name="description" content={description} />
      {noindex ? <meta name="robots" content="noindex" /> : (
        <>
          <link rel="canonical" href={ORIGIN + url} />
          {codes.map((code) => <link key={code} rel="alternate" hrefLang={code} href={ORIGIN + localPath(code, path)} />)}
          <link rel="alternate" hrefLang="x-default" href={ORIGIN + path} />
        </>
      )}
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content={SITE.name} />
      <meta property="og:locale" content={ogLocale(locale)} />
      {codes.filter((code) => code !== locale).map((code) => <meta key={code} property="og:locale:alternate" content={ogLocale(code)} />)}
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={ORIGIN + url} />
      <meta property="og:image" content={`${ORIGIN}/og.jpg`} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:image:alt" content={`${SITE.name}, ${t.site.role}. ${t.site.preview}`} />
      <meta name="twitter:card" content="summary_large_image" />
    </>
  )
}
