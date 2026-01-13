import "./CrownLoader.css";

type CrownLoaderProps = {
  message?: string;
  showText?: boolean;
  size?: "default" | "small";
  textLight?: boolean;
  className?: string;
};

export function CrownLoader({
  message,
  showText = true,
  size = "default",
  textLight = false,
  className = "",
}: CrownLoaderProps) {
  const sizeClass = size === "small" ? " crown-loader-small" : "";
  const textClass = textLight ? " crown-loader-text-light" : "";

  return (
    <div className={`crown-loader opacity-100${sizeClass} ${className}`.trim()}>
      <div className="crown-loader-container">
        <div className="crown-loader-ring-outer" />
        <div className="crown-loader-ring-mid" />
        <div className="crown-loader-orbit">
          <div className="crown-loader-dot" />
        </div>
        <div className="crown-loader-orbit crown-loader-orbit-2">
          <div className="crown-loader-dot" />
        </div>
        <div className="crown-loader-crown-wrap">
          <div
            className={`rounded-full flex items-center justify-center shrink-0 bg-indigo-600 overflow-hidden ${size === "small" ? "w-6 h-6 p-1" : "w-10 h-10 p-1.5"}`}
          >
            <img
              src="/logo.png"
              alt=""
              className={`max-w-full max-h-full object-contain brightness-0 invert ${size === "small" ? "w-3 h-3" : "w-5 h-5"}`}
            />
          </div>
        </div>
      </div>
      {showText && (
        <div className={`crown-loader-text${textClass}`}>
          <span className={message == null || message === "Loading" ? "crown-loader-dots" : ""}>
            {message ?? "Loading"}
          </span>
        </div>
      )}
    </div>
  );
}
