function Logo({ width = 200, height = 200, variant = 'large' }) {
  // In production, Vite does not serve `/src/...` paths.
  // Put images in `frontend/public/` (or `frontend/public/assets/`) and reference them from root.
  // Important in Electron packaged mode: the app is loaded via `file://`.
  // An URL that starts with `/` becomes `file:///1.png` (wrong). Use relative paths.
  const src = variant === 'small' ? '2.png' : '1.png'

  return (
    <img
      src={src}
      onError={(e) => {
        // Fallback to 2.png if 1.png is missing
        if (e.currentTarget.src.endsWith('/1.png') || e.currentTarget.src.endsWith('\\1.png')) {
          e.currentTarget.src = '2.png'
        }
      }}
      width={width}
      height={height}
      alt="Centre International d'Antibes"
      style={{
        objectFit: 'contain',
        transform: variant === 'small' ? 'scale(1.15)' : 'none'
      }}
    />
  )
}
export default Logo