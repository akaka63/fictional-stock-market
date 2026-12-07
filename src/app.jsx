import React, { useEffect, useState } from 'react';
import { clamp, Field, Metric, random, shuffle, yen } from './ui.jsx';

const prefixes=['月舟','青雲','明日葉','星浜','白樹','凪野','風見','橙川'];
const industries=[
  {code:'TRN',name:'モビリティ',good:'新型バッテリー車の受注が伸びました。',bad:'部品不足で生産計画が縮小しました。'},
  {code:'ENG',name:'エナジー',good:'新しい蓄電設備の契約を獲得しました。',bad:'発電設備の稼働が遅れました。'},
  {code:'FOD',name:'フーズ',good:'新商品の売り上げが好調です。',bad:'原材料の調達費が上昇しました。'},
  {code:'TEC',name:'テクノロジー',good:'法人向け新製品の導入が広がりました。',bad:'新製品の発売を延期しました。'},
  {code:'SPC',name:'スペース',good:'小型衛星の打ち上げに成功しました。',bad:'試験機のテストを延期しました。'}
];
const initialCash=1000000;

function openMarket() {
  const names = shuffle(prefixes);
  const companies = industries.map((industry, i) => {
    const price = Math.round(random(750, 4800));
    return { ...industry, company: names[i] + industry.name, price, previous: price, shares: 0, cost: 0, history: [{ tick: 0, price }] };
  });
  return { orders: [], cash: initialCash, realized: 0, companies, tick: 0, news: ['市場が取引を開始しました。'], message: '', error: false };
}

function moveMarket(market, newsChance, newsIndex, rises, changes) {
  const tick = market.tick + 1;
  const active = tick === 1 || newsChance < .52;
  const event = market.companies[newsIndex];
  const news = active ? [tick + '期　' + event.company + '：' + (rises ? event.good : event.bad), ...market.news].slice(0, 7) : market.news;
  const companies = market.companies.map((company, i) => {
    const impact = active && i === newsIndex ? (rises ? .08 : -.08) : 0;
    const price = clamp(Math.round(company.price * (1 + changes[i] + impact)), 25, 1000000);
    return { ...company, price, previous: company.price, history: [...company.history, { tick, price }].slice(-36) };
  });
  return { ...market, tick, news, companies };
}

const signed = value => value > 0 ? '+' + yen(value) : yen(value);

function PriceChart({ company }) {
  const quotes = company.history;
  const prices = quotes.map(entry => entry.price);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const pad = Math.max(10, Math.ceil((max - min) * .1));
  const bottom = Math.max(0, min - pad);
  const top = max + pad;
  const x = i => 71 + i * (445 / Math.max(quotes.length - 1, 1));
  const y = price => 24 + (top - price) / (top - bottom) * 146;
  const last = quotes.at(-1);
  return <svg className="chart" viewBox="0 0 550 215" role="img" aria-label={company.company + 'の株価チャート'}>
    {[0, .25, .5, .75, 1].map(fraction => {
      const price = bottom + (top - bottom) * fraction;
      return <React.Fragment key={fraction}>
        <line x1="70" x2="518" y1={y(price)} y2={y(price)} stroke="#424852" />
        <text x="65" y={y(price) + 4} textAnchor="end" fontSize="12" fill="#b5beca">{yen(price)}</text>
      </React.Fragment>;
    })}
    <polyline points={quotes.map((quote, i) => x(i) + ',' + y(quote.price)).join(' ')} fill="none" stroke="#c9eb85" strokeWidth="2.5" />
    <circle cx={x(quotes.length - 1)} cy={y(last.price)} r="4" fill="#c9eb85" />
    <text x="70" y="198" fontSize="13" fill="#b5beca">{quotes[0].tick}期</text>
    {quotes.length > 1 && <text x="518" y="198" textAnchor="end" fontSize="13" fill="#b5beca">{last.tick}期</text>}
  </svg>;
}

export function Market() {
  const [market, setMarket] = useState(openMarket);
  const [selected, setSelected] = useState(0);
  const [quantity, setQuantity] = useState('10');
  const [auto, setAuto] = useState(true);
  const { cash, realized, companies, news, message, error } = market;
  const equity = cash + companies.reduce((sum, company) => sum + company.shares * company.price, 0);
  const holdings = companies.filter(company => company.shares > 0);
  const company = companies[selected];

  function advance() {
    const chance = Math.random();
    const newsIndex = Math.floor(Math.random() * industries.length);
    const rises = Math.random() < .5;
    const changes = industries.map(() => random(-.036, .036));
    setMarket(previous => moveMarket(previous, chance, newsIndex, rises, changes));
  }

  useEffect(() => {
    if (!auto) return;
    const timer = setInterval(advance, 5000);
    return () => clearInterval(timer);
  }, [auto]);

  function order(event) {
    event.preventDefault();
    const count = Number(quantity);
    if (!Number.isInteger(count) || count < 1 || count > 100000) return;
    const selling = event.nativeEvent.submitter?.value === 'sell';
    setMarket(previous => {
      const stock = previous.companies[selected];
      const cost = count * stock.price;
      if (selling && count > stock.shares) return { ...previous, error: true, message: '保有株数が不足しています。' };
      if (!selling && cost > previous.cash) return { ...previous, error: true, message: '購入資金が不足しています。' };
      const basis = selling ? stock.cost * count / stock.shares : 0;
      const shares = stock.shares + (selling ? -count : count);
      const updated = { ...stock, shares, cost: shares === 0 ? 0 : stock.cost + (selling ? -basis : cost) };
      return {
        ...previous,
        cash: previous.cash + (selling ? cost : -cost),
        orders: [...previous.orders, { id: previous.orders.length + 1, tick: previous.tick, company: stock.company, count, cost, selling }],
        realized: previous.realized + (selling ? cost - basis : 0),
        companies: previous.companies.map((item, i) => i === selected ? updated : item),
        error: false,
        message: stock.company + 'を ' + count + ' 株、' + yen(cost) + 'で' + (selling ? '売却' : '購入') + 'しました。',
      };
    });
  }

  function reset() {
    setMarket(openMarket());
    setSelected(0);
    setQuantity('10');
    setAuto(true);
  }

  return <>
    <div className="metrics">
      <Metric label="資産総額">{yen(equity)}</Metric><Metric label="現金">{yen(cash)}</Metric>
      <Metric label="通算損益">{signed(equity - initialCash)}</Metric><Metric label="実現損益">{signed(realized)}</Metric>
    </div>
    <div className="split stage-first">
      <section className="panel stage market-graph">
        <h2>{company.company} {yen(company.price)}</h2>
        <PriceChart company={company} />
        <div className="scroll" tabIndex={0}><table>
          <thead><tr><th>銘柄</th><th>株価</th><th>前期比</th></tr></thead>
          <tbody>{companies.map(item => {
            const change = item.price - item.previous;
            return <tr key={item.code}><td>{item.code}　{item.company}</td><td>{yen(item.price)}</td>
              <td className={change > 0 ? 'good' : change < 0 ? 'warn' : undefined}>{signed(change)}</td></tr>;
          })}</tbody>
        </table></div>
      </section>
      <section className="panel stack market-trade">
        <h2>仮想取引</h2>
        <form className="stack" onSubmit={order}>
          <Field label="架空銘柄"><select value={selected} onChange={event => setSelected(Number(event.target.value))}>
            {companies.map((item, i) => <option key={item.code} value={i}>{item.company}</option>)}
          </select></Field>
          <Field label="数量（株）"><input type="number" min={1} max={100000} required value={quantity} onChange={event => setQuantity(event.target.value)} /></Field>
          <p className="order-preview">約定見込み <strong>{quantity && Number(quantity) > 0 ? yen(company.price * Number(quantity)) : '—'}</strong></p>
          <div className="row">
            <button className="primary" type="submit" value="buy">購入</button>
            <button type="submit" value="sell">売却</button>
          </div>
        </form>
        <div className="row">
          <button onClick={advance}>相場を進める</button>
          <button aria-pressed={auto} onClick={() => setAuto(!auto)}>自動更新</button>
          <button onClick={reset}>初期化</button>
        </div>
        <p className="muted">自動更新は5秒ごと。価格、企業、ニュースはすべて架空です。</p>
        <p className={'status' + (error ? ' warn' : '')} aria-live="polite">{message}</p>
      </section>
    </div>
    <div className="split equal">
      <section className="panel market-data">
        <h2>保有銘柄</h2>
        {holdings.length ? <div className="scroll" tabIndex={0}><table>
          <thead><tr><th>銘柄</th><th>株数</th><th>平均取得</th><th>評価額</th><th>評価損益</th></tr></thead>
          <tbody>{holdings.map(item => {
            const value = item.price * item.shares;
            return <tr key={item.code}><td>{item.company}</td><td>{item.shares}</td><td>{yen(item.cost / item.shares)}</td>
              <td>{yen(value)}</td><td className={value < item.cost ? 'warn' : 'good'}>{signed(value - item.cost)}</td></tr>;
          })}</tbody>
        </table></div> : <p className="muted">保有株はありません。</p>}
      </section>
      <section className="panel"><h2>架空ニュース</h2><ul className="news">{news.map(item => <li key={item}>{item}</li>)}</ul></section>
    </div>
    <section className="panel order-ledger">
      <div className="panel-head"><h2>取引履歴</h2><span className="muted">{market.orders.length}件</span></div>
      {market.orders.length ? <div className="scroll" tabIndex={0} role="region" aria-label="取引履歴の表">
        <table><thead><tr><th>時点</th><th>銘柄</th><th>売買</th><th>数量</th><th>約定額</th></tr></thead>
          <tbody>{[...market.orders].reverse().map(entry => <tr key={entry.id}>
            <td>{entry.tick}期</td><td>{entry.company}</td><td>{entry.selling ? '売却' : '購入'}</td>
            <td>{entry.count} 株</td><td>{yen(entry.cost)}</td>
          </tr>)}</tbody>
        </table>
      </div> : <p className="muted">購入・売却すると約定内容をここに記録します。</p>}
    </section>
  </>;
}
