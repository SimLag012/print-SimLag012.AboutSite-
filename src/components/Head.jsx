import { SITE } from '../data/site'

const ORIGIN = 'https://simlag012-about-site.vercel.app'

export default function Head({ path, title, description, noindex }) {
  return (
    <>
      <title>{title}</title>
      <meta name="description" content={description} />
      {noindex ? <meta name="robots" content="noindex" /> : <link rel="canonical" href={ORIGIN + path} />}
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content={SITE.name} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={ORIGIN + path} />
      <meta property="og:image" content={`${ORIGIN}/og.png`} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:image:alt" content={`${SITE.name}, ${SITE.role}. A twisted ribbon of coloured glass.`} />
      <meta name="twitter:card" content="summary_large_image" />
    </>
  )
}
