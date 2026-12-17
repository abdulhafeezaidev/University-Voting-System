interface LogoMarkProps {
  size?: number;
}

/** Official ECN — Election Commission NUML seal. */
function LogoMark({ size = 36 }: LogoMarkProps) {
  return (
    <img
      src="/ecn-logo.png"
      alt="ECN — Election Commission NUML"
      width={size}
      height={size}
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        objectFit: "cover",
        flexShrink: 0,
        display: "block",
      }}
    />
  );
}

export default LogoMark;
