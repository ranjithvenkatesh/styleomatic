/** Hand a file to the browser's own download. */
export function download(blob: Blob, name: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  // iPhones read the file only after asking the person, so do not take it away at once.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
}
