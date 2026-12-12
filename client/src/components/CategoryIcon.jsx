// Simple line icons so collectors can recognise each choice without reading.
const PATHS = {
  phone: <><rect x="6" y="2.5" width="10" height="17" rx="2" /><path d="M10 16.5h2" /></>,
  earphones: <><path d="M4 13V11a7 7 0 0114 0v2" /><rect x="3" y="12.5" width="4" height="6" rx="1.5" /><rect x="15" y="12.5" width="4" height="6" rx="1.5" /></>,
  bottle: <path d="M9 2.5h4v3l1.5 2v11a1.5 1.5 0 01-1.5 1.5H9A1.5 1.5 0 017.5 18.5v-11L9 5.5z" />,
  bag: <><rect x="3.5" y="7" width="15" height="12" rx="2" /><path d="M8 7V5a3 3 0 016 0v2" /></>,
  id_card: <><rect x="2.5" y="5" width="17" height="12" rx="2" /><circle cx="7.5" cy="10.5" r="2" /><path d="M12 9.5h5M12 12.5h3.5" /></>,
  keys: <><circle cx="7.5" cy="8" r="4" /><path d="M10.5 10.5l7 7M14.5 14.5l2-2M16.5 16.5l1.5-1.5" /></>,
  book: <path d="M4 4.5h6a2 2 0 012 2V19a1.5 1.5 0 00-1.5-1.5H4zM18 4.5h-6M18 4.5v13h-6.5" />,
  stationery: <><path d="M5 17l9.5-9.5 2.5 2.5L7.5 19.5H5z" /><path d="M13 9l2.5 2.5" /></>,
  clothing: <path d="M8 3.5L4 6l1.5 4H7.5v9h7v-9h2L18 6l-4-2.5a3 3 0 01-6 0z" />,
  other: <><circle cx="5" cy="11" r="1.2" /><circle cx="11" cy="11" r="1.2" /><circle cx="17" cy="11" r="1.2" /></>,
  lock: <><rect x="5" y="10" width="12" height="8.5" rx="2" /><path d="M7.5 10V7.5a3.5 3.5 0 017 0V10" /></>,
  camera: <><rect x="2.5" y="6.5" width="17" height="12" rx="2.5" /><circle cx="11" cy="12.5" r="3.3" /><path d="M8 6.5l1.3-2.3h3.4L14 6.5" /></>,
};

export default function CategoryIcon({ name, size = 22, color = 'currentColor' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" aria-hidden="true" fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      {PATHS[name] || PATHS.other}
    </svg>
  );
}
