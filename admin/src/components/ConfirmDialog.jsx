import { Dialog } from './Dialog.jsx';

export function ConfirmDialog({ title, message, confirmLabel, danger = false, onConfirm, onCancel }) {
  return (
    <Dialog title={title} onClose={onCancel}>
      <p>{message}</p>
      <div class="dialog-actions">
        <button class="button" type="button" onClick={onCancel}>Cancelar</button>
        <button class={`button ${danger ? 'button-danger' : 'button-primary'}`} type="button" onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </Dialog>
  );
}
