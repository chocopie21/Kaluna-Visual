import { useRef, useState } from 'react';
import { motion, useMotionValue, useSpring } from 'motion/react';
import './TiltedCard.css';

const springValues = {
  damping: 26,
  stiffness: 140,
  mass: 1.2
};

export default function TiltedCard({
  imageSrc,
  altText = 'Portfolio preview',
  captionText = '',
  containerHeight = '300px',
  containerWidth = '100%',
  imageHeight = '300px',
  imageWidth = '300px',
  scaleOnHover = 1.04,
  rotateAmplitude = 7,
  showMobileWarning = false,
  showTooltip = false,
  overlayContent = null,
  posterSrc = '',
  displayOverlayContent = false,
  isVideo = false
}) {
  const ref = useRef(null);
  const videoRef = useRef(null);

  const videoSourceUrl = isVideo && imageSrc && !imageSrc.includes('#t=')
    ? `${imageSrc}#t=0.1`
    : imageSrc;

  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotateX = useSpring(useMotionValue(0), springValues);
  const rotateY = useSpring(useMotionValue(0), springValues);
  const scale = useSpring(1, springValues);
  const opacity = useSpring(0);
  const rotateFigcaption = useSpring(0, {
    stiffness: 350,
    damping: 30,
    mass: 1
  });

  const [lastY, setLastY] = useState(0);

  function handleMouse(e) {
    if (!ref.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const rect = ref.current.getBoundingClientRect();
    const offsetX = e.clientX - rect.left - rect.width / 2;
    const offsetY = e.clientY - rect.top - rect.height / 2;

    const rotationX = (offsetY / (rect.height / 2)) * -rotateAmplitude;
    const rotationY = (offsetX / (rect.width / 2)) * rotateAmplitude;

    rotateX.set(rotationX);
    rotateY.set(rotationY);

    x.set(e.clientX - rect.left);
    y.set(e.clientY - rect.top);

    const velocityY = offsetY - lastY;
    rotateFigcaption.set(-velocityY * 0.6);
    setLastY(offsetY);
  }

  function handleMouseEnter() {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      scale.set(scaleOnHover);
    }
    opacity.set(1);
    if (isVideo && videoRef.current) {
      videoRef.current.play().catch(() => {});
    }
  }

  function handleMouseLeave() {
    opacity.set(0);
    scale.set(1);
    rotateX.set(0);
    rotateY.set(0);
    rotateFigcaption.set(0);
    if (isVideo && videoRef.current) {
      videoRef.current.pause();
      try {
        videoRef.current.currentTime = 0.1;
      } catch {
        // Ignore seek errors before metadata is ready
      }
    }
  }

  return (
    <figure
      ref={ref}
      className="tilted-card-figure"
      style={{
        height: containerHeight,
        width: containerWidth
      }}
      onMouseMove={handleMouse}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {showMobileWarning && (
        <div className="tilted-card-mobile-alert">This effect is not optimized for mobile. Check on desktop.</div>
      )}

      <motion.div
        className="tilted-card-inner"
        style={{
          width: imageWidth,
          height: imageHeight,
          rotateX,
          rotateY,
          scale
        }}
      >
        {isVideo ? (
          <motion.video
            ref={videoRef}
            src={videoSourceUrl}
            poster={posterSrc}
            className="tilted-card-img"
            muted
            playsInline
            loop
            preload="metadata"
            onContextMenu={(e) => e.preventDefault()}
            style={{
              width: imageWidth,
              height: imageHeight,
              objectFit: 'cover'
            }}
          />
        ) : (
          <motion.img
            src={imageSrc}
            alt={altText}
            className="tilted-card-img"
            loading="lazy"
            onContextMenu={(e) => e.preventDefault()}
            draggable="false"
            style={{
              width: imageWidth,
              height: imageHeight,
              objectFit: 'cover',
              objectPosition: 'center'
            }}
          />
        )}

        {displayOverlayContent && overlayContent && (
          <motion.div className="tilted-card-overlay">{overlayContent}</motion.div>
        )}
      </motion.div>

      {showTooltip && (
        <motion.figcaption
          className="tilted-card-caption"
          style={{
            x,
            y,
            opacity,
            rotate: rotateFigcaption
          }}
        >
          {captionText}
        </motion.figcaption>
      )}
    </figure>
  );
}
