export default function NotFound() {
  return (
    <section className="wrap project-header">
      <h1>Page not found</h1>
      <div className="text">
        <p className="lead">No page exists at this address. It may have moved, or the link may have a typo.</p>
        <ul className="links">
          <li><a href="/">Home</a></li>
          <li><a href="/#work">All work</a></li>
        </ul>
      </div>
    </section>
  )
}
