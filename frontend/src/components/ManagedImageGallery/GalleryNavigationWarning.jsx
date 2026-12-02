import { createPortal } from "react-dom";

export default function GalleryNavigationWarning({ children }) {
  const target = document.querySelector("dialog[open] [data-gallery-navigation]");
  return target ? createPortal(children, target) : children;
}
