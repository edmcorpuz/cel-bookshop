/** Cel-shaded loading screen: a little book flipping its pages. Same markup as index.html's pre-JS loader. */
export function Loader() {
  return (
    <div className="loader" role="status" aria-label="Loading the bookshop">
      <div className="loader-book" aria-hidden>
        <i />
        <i />
        <i />
      </div>
      <p>Dusting the shelves…</p>
    </div>
  )
}
