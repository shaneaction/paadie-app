import logoMark from "@assets/image_1771880666754.png";

export default function Logo() {
  return (
    <a href="/" style={{ display: "flex", alignItems: "center", gap: 14, textDecoration: "none" }}>
      <img
        src={logoMark}
        alt="PAADIE"
        style={{ height: 38, width: "auto", display: "block" }}
      />
      <span
        style={{
          fontWeight: 800,
          fontSize: 25,
          letterSpacing: "0.06em",
          color: "#0A1A2E",
        }}
      >
        PAADIE
      </span>
    </a>
  );
}
