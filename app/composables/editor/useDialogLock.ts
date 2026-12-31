/** For a dialog that replaces what the editor has open. */
export function useDialogLock(dialogRef: any) {
  const isLocked = ref(false);

  // What is open is about to be replaced, so an edit made now would be lost.
  const lock = (locked: boolean) => {
    isLocked.value = locked;
    Object.assign(dialogRef.value.options.props, {
      closable: !locked,
      closeOnEscape: !locked,
    });
    // The dialogs are outside the app root. Without its close button one has
    // nothing to hold the focus, and Tab would reach the editor.
    document.getElementById('__nuxt')!.inert = locked;
  };

  return { isLocked, lock };
}
