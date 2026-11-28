'use client';
import { useLayoutEffect, type RefObject } from 'react';

const VIEWPORT_PADDING = 12;
const MENU_GAP = 6;
const MIN_MENU_HEIGHT = 110;

export function useDropdownPosition(
  isOpen: boolean,
  menuRef: RefObject<HTMLDivElement | null>,
  defaultMaxHeight?: number
) {
  useLayoutEffect(() => {
    if (!isOpen) return;

    const updatePosition = () => {
      const menu = menuRef.current;
      const wrapper = menu?.parentElement;
      if (!menu || !wrapper) return;

      menu.style.left = '';
      menu.style.right = '';
      menu.style.top = '';
      menu.style.bottom = '';
      menu.style.marginTop = '';
      menu.style.marginBottom = '';
      menu.style.maxHeight = 'none';

      const wrapperRect = wrapper.getBoundingClientRect();
      const vw = document.documentElement.clientWidth || window.innerWidth;
      const vv = window.visualViewport;
      const topBound = Math.max(
        VIEWPORT_PADDING,
        (vv?.offsetTop ?? 0) + VIEWPORT_PADDING
      );
      const bottomBound = vv
        ? Math.min(window.innerHeight, vv.offsetTop + vv.height) - VIEWPORT_PADDING
        : window.innerHeight - VIEWPORT_PADDING;

      const menuWidth = menu.offsetWidth;
      const naturalHeight = menu.scrollHeight;
      const targetHeight = defaultMaxHeight
        ? Math.min(naturalHeight, defaultMaxHeight)
        : naturalHeight;

      const spaceBelow = bottomBound - wrapperRect.bottom - MENU_GAP;
      const spaceAbove = wrapperRect.top - topBound - MENU_GAP;
      const openUp = spaceBelow < targetHeight && spaceAbove > spaceBelow;
      const availableHeight = openUp ? spaceAbove : spaceBelow;
      const clampedHeight = Math.max(MIN_MENU_HEIGHT, Math.floor(availableHeight));
      const finalMaxHeight = defaultMaxHeight
        ? Math.min(defaultMaxHeight, clampedHeight)
        : clampedHeight;

      const triggerCenter = wrapperRect.left + wrapperRect.width / 2;
      const preferRightAlign =
        triggerCenter >= vw / 2 &&
        wrapperRect.left + menuWidth > vw - VIEWPORT_PADDING;
      const desiredViewportLeft = preferRightAlign
        ? wrapperRect.right - menuWidth
        : wrapperRect.left;
      const maxViewportLeft = Math.max(
        VIEWPORT_PADDING,
        vw - VIEWPORT_PADDING - menuWidth
      );
      const clampedViewportLeft = Math.min(
        maxViewportLeft,
        Math.max(VIEWPORT_PADDING, desiredViewportLeft)
      );
      const leftOffset = Math.round(clampedViewportLeft - wrapperRect.left);

      menu.style.left = `${leftOffset}px`;
      menu.style.right = 'auto';
      menu.style.maxHeight = `${finalMaxHeight}px`;

      if (openUp) {
        menu.style.top = 'auto';
        menu.style.bottom = '100%';
        menu.style.marginTop = '0px';
        menu.style.marginBottom = `${MENU_GAP}px`;
      } else {
        menu.style.top = '100%';
        menu.style.bottom = 'auto';
        menu.style.marginTop = `${MENU_GAP}px`;
        menu.style.marginBottom = '0px';
      }
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, { passive: true });
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition);
    };
  }, [isOpen, menuRef, defaultMaxHeight]);
}