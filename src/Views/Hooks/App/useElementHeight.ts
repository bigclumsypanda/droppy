import { type RefObject, useLayoutEffect, useState } from "react";

export function useElementHeight(ref: RefObject<HTMLElement | null>): number | null
{
  const [height, setHeight] = useState<number | null>(null);

  useLayoutEffect(() => {
    const element = ref.current;

    if (element === null) {
      return;
    }

    setHeight(element.getBoundingClientRect().height);

    const observer = new ResizeObserver(([entry]) => {
      if (entry !== undefined) {
        setHeight(entry.contentRect.height);
      }
    });

    observer.observe(element);

    return () => observer.disconnect();
  }, [ref]);

  return height;
}
