// Client helper for the network forms.
import { startTransition } from "react";

/**
 * onSubmit handler that sends the form to a useActionState action WITHOUT React's automatic form reset.
 * (With <form action>, React 19 resets the form after the action. That puts controlled <select>s, such as the
 * layout or the stop of a row, back to their first option while the component state keeps the chosen value,
 * so the next submit would send the wrong value. Here every field simply keeps what was typed.)
 */
export function submitTo(formAction) {
  return (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => formAction(data));
  };
}
