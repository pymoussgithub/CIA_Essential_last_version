function Logo({ width = 200, height = 200, variant = 'large' }) {
  const src = variant === 'small' ? '/src/assets/2.png' : '/src/assets/1.png'

  return (
    <img
      src={src}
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