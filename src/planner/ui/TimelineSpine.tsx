import { useLayoutEffect, useRef, useState } from 'react';

type Geometry = { top: number; left: number; height: number; pastHeight: number; maskImage: string };

// One line spans all sections, including the archive controls and patch headings.
// Measure actual marker centers so wrapping, resizing, and editors cannot leave gaps.
export function TimelineSpine() {
  const ref = useRef<HTMLDivElement>(null);
  const [geometry, setGeometry] = useState<Geometry | null>(null);

  useLayoutEffect(() => {
    const content = ref.current!.parentElement!;
    let frame = 0;

    function measure() {
      const markers = [...content.querySelectorAll<HTMLElement>('.phase-marker i')];
      if (markers.length < 2) {
        setGeometry(null);
        return;
      }
      const bounds = content.getBoundingClientRect();
      const first = markers[0].getBoundingClientRect();
      const last = markers[markers.length - 1].getBoundingClientRect();
      const preview = content.querySelector('.archive-preview')?.getBoundingClientRect();
      const startsInPreview = Boolean(markers[0].closest('.archive-preview'));
      const start = preview && startsInPreview ? preview.top : first.y + first.height / 2;
      // Fade the same stroke on both sides of the preview. An interior preview
      // also meets a visible line above, so both of its edges stay full strength.
      let maskImage = 'none';
      if (preview) {
        const bottom = preview.bottom - start;
        maskImage = startsInPreview
          ? `linear-gradient(transparent, black ${bottom}px)`
          : `linear-gradient(black ${preview.top - start}px, rgb(0 0 0 / 35%) ${bottom - preview.height / 2}px, black ${bottom}px)`;
      }
      const current = content.querySelector('.phase-marker.current i')?.getBoundingClientRect();
      const hasPast = Boolean(content.querySelector('.phase-marker.past'));
      const next = {
        top: start - bounds.y,
        left: first.x + first.width / 2 - bounds.x - 0.5,
        height: last.y + last.height / 2 - start,
        pastHeight: hasPast && current ? current.y + current.height / 2 - start : 0,
        maskImage,
      };
      setGeometry(previous => previous && Object.keys(next).every(
        key => previous[key as keyof Geometry] === next[key as keyof Geometry],
      ) ? previous : next);
    }

    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    }

    const resize = new ResizeObserver(schedule);
    resize.observe(content);
    const mutations = new MutationObserver(schedule);
    mutations.observe(content, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    measure();
    return () => {
      resize.disconnect();
      mutations.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  return <div ref={ref} className="timeline-spine" aria-hidden="true"
    style={geometry ? { top: geometry.top, left: geometry.left, height: geometry.height, maskImage: geometry.maskImage } : { display: 'none' }}>
    <div className="timeline-spine-past" style={{ height: geometry?.pastHeight ?? 0 }} />
  </div>;
}
