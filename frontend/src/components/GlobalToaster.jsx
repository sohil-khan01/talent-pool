import { useEffect, useState } from 'react';
import { toastStore } from '../utils/toast';
import { ToastContainer } from './Toast';

/** Mounted once at the top of the app: shows every toast raised anywhere on the website. */
export default function GlobalToaster() {
  const [items, setItems] = useState([]);
  useEffect(() => toastStore.subscribe(setItems), []);
  return <ToastContainer toasts={items} onRemove={toastStore.remove} />;
}
