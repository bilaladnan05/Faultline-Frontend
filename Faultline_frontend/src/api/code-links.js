export function sourceUrl(repository, snapshot, node) {
  if (!node.path || !snapshot?.sha) return null;
  const path = node.path.split("/").map(encodeURIComponent).join("/");
  const location = node.line ? `#L${node.line}` : "";
  return `https://github.com/${encodeURIComponent(repository.owner)}/${encodeURIComponent(repository.name)}/blob/${snapshot.sha}/${path}${location}`;
}
