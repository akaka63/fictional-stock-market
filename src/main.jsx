import React from 'react';
import { createRoot } from 'react-dom/client';
import { Market } from './app.jsx';
import './style.css';

function App() {
  return <>
    <main className="wrap">
      <header className="apphead">
        <div className="head-controls">
          <span className="icon" aria-hidden="true">⌁</span>
          <a className="source-link" href="https://github.com/akaka63/fictional-stock-market">GitHub</a>
        </div>
        <div><h1>架空株式市場シミュレーター</h1><p>架空の株価を見ながら仮想資金で売買する。</p></div>
      </header>
      <Market />
    </main>
    <footer className="wrap footer">入力や進行状況はページの再読み込みでリセットされます。</footer>
  </>;
}

createRoot(document.getElementById('root')).render(<App />);
