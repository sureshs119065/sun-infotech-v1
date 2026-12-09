import { Component } from 'react'

// Tiny boundary so an optional asset (e.g. the HDR environment) can fail without killing the scene.
export default class ErrorBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error) {
    console.warn('[ErrorBoundary]', error?.message || error)
  }
  render() {
    return this.state.failed ? this.props.fallback ?? null : this.props.children
  }
}
