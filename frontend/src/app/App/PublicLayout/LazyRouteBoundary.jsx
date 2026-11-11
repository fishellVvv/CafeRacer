import { Component } from "react";

import { LazyImportError } from "./lazyImportError.js";

export default class LazyRouteBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error && !(this.state.error instanceof LazyImportError)) throw this.state.error;
    if (this.state.error) return <div role="alert">
      <p>No se ha podido cargar esta página. Comprueba tu conexión e inténtalo de nuevo.</p>
      <button type="button" onClick={() => window.location.reload()}>Recargar página</button>
    </div>;
    return this.props.children;
  }
}
