import { useEffect, useState, type RefObject } from "react";

export function createVisibility() {
  const targets = new Map<Element, (visible: boolean) => void>();
  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) targets.get(target)?.(isIntersecting);
  });
  return {
    use(ref: RefObject<Element | null>): boolean {
      const [visible, setVisible] = useState(false);
      useEffect(() => {
        const element = ref.current;
        if (!element) return;
        targets.set(element, setVisible);
        observer.observe(element);
        return () => {
          observer.unobserve(element);
          targets.delete(element);
        };
      }, [ref]);
      return visible;
    },
    stop: () => observer.disconnect(),
  };
}
