import React, { useRef, useEffect } from 'react';

const Particles: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let particles: Particle[] = [];
    let lightningBolts: Lightning[] = [];

    class Particle {
        x: number;
        y: number;
        vx: number;
        vy: number;
        radius: number;
        opacity: number;
        opacityDirection: number;

        constructor(canvasWidth: number, canvasHeight: number) {
            this.x = Math.random() * canvasWidth;
            this.y = Math.random() * canvasHeight;
            this.vx = (Math.random() - 0.5) * 0.4;
            this.vy = (Math.random() - 0.5) * 0.4;
            this.radius = Math.random() * 1.5 + 0.5;
            this.opacity = Math.random() * 0.5 + 0.1;
            this.opacityDirection = Math.random() > 0.5 ? 1 : -1;
        }

        update(canvasWidth: number, canvasHeight: number) {
            this.x += this.vx;
            this.y += this.vy;

            if (this.x > canvasWidth + 5) this.x = -5;
            if (this.x < -5) this.x = canvasWidth + 5;
            if (this.y > canvasHeight + 5) this.y = -5;
            if (this.y < -5) this.y = canvasHeight + 5;

            this.opacity += 0.003 * this.opacityDirection;
            if (this.opacity > 0.7 || this.opacity < 0.05) {
                this.opacityDirection *= -1;
            }
            if (this.opacity < 0) this.opacity = 0;
            if (this.opacity > 1) this.opacity = 1;
        }

        draw(context: CanvasRenderingContext2D) {
            context.beginPath();
            context.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
            context.fillStyle = `rgba(34, 211, 238, ${this.opacity})`;
            context.fill();
        }
    }
    
    class Lightning {
        startX: number;
        startY: number;
        endX: number;
        endY: number;
        life: number;
        maxLife: number;
        segments: {x: number, y: number}[][];

        constructor(canvasWidth: number, canvasHeight: number) {
            const edge = Math.floor(Math.random() * 4);
            switch(edge) {
                case 0: // Top edge
                    this.startX = Math.random() * canvasWidth;
                    this.startY = 0;
                    this.endX = Math.random() * canvasWidth;
                    this.endY = canvasHeight;
                    break;
                case 1: // Right edge
                    this.startX = canvasWidth;
                    this.startY = Math.random() * canvasHeight;
                    this.endX = 0;
                    this.endY = Math.random() * canvasHeight;
                    break;
                case 2: // Bottom edge
                    this.startX = Math.random() * canvasWidth;
                    this.startY = canvasHeight;
                    this.endX = Math.random() * canvasWidth;
                    this.endY = 0;
                    break;
                default: // Left edge
                    this.startX = 0;
                    this.startY = Math.random() * canvasHeight;
                    this.endX = canvasWidth;
                    this.endY = Math.random() * canvasHeight;
                    break;
            }

            this.life = 50;
            this.maxLife = this.life;
            this.segments = [];
            this.createSegments();
        }

        createSegments() {
            const initialSegment = [{ x: this.startX, y: this.startY }, { x: this.endX, y: this.endY }];
            let segmentList = [initialSegment];
            const maxDisplacement = Math.sqrt((this.endX - this.startX)**2 + (this.endY - this.startY)**2) / 15;

            for (let i = 0; i < 7; i++) {
                const newSegmentList: {x: number, y: number}[][] = [];
                for (const seg of segmentList) {
                    const midX = (seg[0].x + seg[1].x) / 2;
                    const midY = (seg[0].y + seg[1].y) / 2;

                    const displacement = (Math.random() - 0.5) * maxDisplacement / (Math.pow(1.5, i));
                    const perp = Math.atan2(seg[1].y - seg[0].y, seg[1].x - seg[0].x) + Math.PI / 2;

                    const newMidX = midX + Math.cos(perp) * displacement;
                    const newMidY = midY + Math.sin(perp) * displacement;

                    newSegmentList.push([seg[0], { x: newMidX, y: newMidY }]);
                    newSegmentList.push([{ x: newMidX, y: newMidY }, seg[1]]);
                }
                segmentList = newSegmentList;
            }
            this.segments = segmentList;
        }

        update() {
            this.life--;
        }

        draw(context: CanvasRenderingContext2D) {
            if (this.life <= 0) return;
            const alpha = this.life / this.maxLife;
            context.save();
            context.globalAlpha = alpha * 0.8;
            context.strokeStyle = 'rgba(255, 255, 255, 0.9)';
            context.lineWidth = 1.5;
            context.shadowBlur = 30;
            context.shadowColor = 'rgba(107, 237, 255, 1)';
            
            context.beginPath();
            for (const seg of this.segments) {
                context.moveTo(seg[0].x, seg[0].y);
                context.lineTo(seg[1].x, seg[1].y);
            }
            context.stroke();
            context.restore();
        }
    }

    let lightningTimeoutId: number;
    const triggerLightning = () => {
      if (!canvas) return;
      lightningBolts.push(new Lightning(canvas.width, canvas.height));
      const randomDelay = Math.random() * 4000 + 1000; // More frequent: 1-5 seconds
      lightningTimeoutId = window.setTimeout(triggerLightning, randomDelay);
    };

    const init = () => {
        if (!canvas) return;
        particles = [];
        const particleCount = Math.floor((canvas.width * canvas.height) / 18000);
        for (let i = 0; i < particleCount; i++) {
            particles.push(new Particle(canvas.width, canvas.height));
        }
    };
    
    const resizeCanvas = () => {
      if (!canvas) return;
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      init();
    };

    const animate = () => {
        if (!ctx || !canvas) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        particles.forEach(p => {
            p.update(canvas.width, canvas.height);
            p.draw(ctx);
        });

        lightningBolts = lightningBolts.filter(bolt => {
            bolt.update();
            bolt.draw(ctx);
            return bolt.life > 0;
        });

        animationFrameId = requestAnimationFrame(animate);
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    
    triggerLightning();
    animate();

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      cancelAnimationFrame(animationFrameId);
      clearTimeout(lightningTimeoutId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        zIndex: -1,
      }}
      aria-hidden="true"
    />
  );
};

export default Particles;