// Pager.jsx: Previous / Next buttons. PHP's page_out() sends { page, total_pages, ... }.
// It renders nothing when there is only one page.
export default function Pager({ data, onPage }) {
  if (!data || data.total_pages <= 1) return null
  return (
    <nav className="pager" aria-label="Pages">
      {/* Disabled on the first page. */}
      <button className="ghost" disabled={data.page <= 1} onClick={() => onPage(data.page - 1)}>Previous</button>
      <span>Page {data.page} of {data.total_pages}</span>
      {/* Disabled on the last page. */}
      <button className="ghost" disabled={data.page >= data.total_pages} onClick={() => onPage(data.page + 1)}>Next</button>
    </nav>
  )
}
