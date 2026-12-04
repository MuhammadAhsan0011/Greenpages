import Image from "next/image";

// The seller's photo, or the first letter of their name when there is none.
export default function SellerAvatar({ name, photoUrl, size = 46 }) {
  return (
    <span
      className="product-seller-avatar"
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}
    >
      {photoUrl ? (
        <Image src={photoUrl} alt="" width={size} height={size} sizes={`${size}px`} />
      ) : (
        name.charAt(0).toUpperCase()
      )}
    </span>
  );
}
