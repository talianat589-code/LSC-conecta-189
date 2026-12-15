
import {
  Component,
  type ErrorInfo,
  type ReactNode,
} from "react";

type Props = {
  children: ReactNode;
};

type State = {
  error: Error | null;
};

export default class LSCErrorBoundary extends Component<
  Props,
  State
> {
  state: State = {
    error: null,
  };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(
      "Error aislado en una sección de LSC Conecta:",
      error,
      info.componentStack
    );
  }

  render() {
    if (this.state.error) {
      return (
        <section
          className="panel"
          role="alert"
        >
          <h3>Esta sección tuvo un problema</h3>

          <p>
            El resto de LSC Conecta sigue disponible.
            No necesitas regresar al Laboratorio.
          </p>

          <p>
            <strong>Detalle técnico:</strong>
          </p>

          <pre
            style={{
              whiteSpace: "pre-wrap",
              overflowWrap: "anywhere",
            }}
          >
            {this.state.error.message}
          </pre>

          <button
            type="button"
            onClick={() => this.setState({ error: null })}
          >
            Reintentar esta sección
          </button>
        </section>
      );
    }

    return this.props.children;
  }
}
