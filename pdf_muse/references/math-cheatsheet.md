# Cheatsheet Rumus LaTeX untuk pdf-muse

Semua contoh langsung dipakai di Markdown. `$...$` inline, `$$...$$` display.

## Daftar isi
1. Dasar
2. Kalkulus
3. Aljabar linear
4. Persamaan bertahap & kasus
5. Statistik & probabilitas
6. Fisika & satuan
7. Kimia
8. Tips tata letak

## 1. Dasar

| Hasil | Kode |
|---|---|
| pecahan | `\frac{a}{b}`, kecil: `\tfrac{a}{b}` |
| akar | `\sqrt{x}`, `\sqrt[3]{x}` |
| pangkat/indeks | `x^{2}`, `x_{i}`, `x_i^2` |
| kali/bagi | `\times`, `\cdot`, `\div` |
| pertidaksamaan | `\leq`, `\geq`, `\neq`, `\approx`, `\equiv` |
| Yunani | `\alpha \beta \gamma \delta \theta \lambda \mu \pi \sigma \phi \omega \Delta \Sigma \Omega` |
| himpunan | `\in`, `\notin`, `\subset`, `\cup`, `\cap`, `\emptyset`, `\mathbb{R}`, `\mathbb{N}` |
| logika | `\land`, `\lor`, `\neg`, `\Rightarrow`, `\Leftrightarrow`, `\forall`, `\exists` |
| teks dalam rumus | `\text{jika } x > 0` |
| tanda kurung otomatis | `\left( \frac{a}{b} \right)` |
| nilai mutlak | `\left| x \right|` |

Rumus kuadrat:

```markdown
$$x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}$$
```

## 2. Kalkulus

```markdown
$$\lim_{x \to 0} \frac{\sin x}{x} = 1$$

$$\frac{d}{dx}\left(x^n\right) = n x^{n-1}, \qquad \frac{\partial f}{\partial x}$$

$$\int_{a}^{b} f(x)\,dx = F(b) - F(a)$$

$$\iint_D f(x,y)\,dA, \qquad \oint_C \vec{F}\cdot d\vec{r}$$

$$\sum_{n=1}^{\infty} \frac{1}{n^2} = \frac{\pi^2}{6}$$

$$\prod_{i=1}^{n} a_i$$
```

Beri `\,` sebelum `dx` agar jarak rapi.

## 3. Aljabar linear

```markdown
$$A = \begin{pmatrix} a & b \\ c & d \end{pmatrix}, \quad
\det A = ad - bc$$

$$\begin{bmatrix} 1 & 0 \\ 0 & 1 \end{bmatrix}
\begin{bmatrix} x \\ y \end{bmatrix} =
\begin{bmatrix} x \\ y \end{bmatrix}$$

$$\mathbf{A}\mathbf{x} = \lambda \mathbf{x}$$

$$\begin{vmatrix} a & b \\ c & d \end{vmatrix}$$
```

Jenis matriks: `pmatrix` (), `bmatrix` [], `vmatrix` | |, `Bmatrix` { }. Elipsis: `\cdots`, `\vdots`, `\ddots`.

## 4. Persamaan bertahap & kasus

Sejajar di tanda sama dengan (tanpa `$$`, langsung di Markdown):

```markdown
\begin{align}
(x+2)^2 - 9 &= 0 \\
(x+2)^2 &= 9 \\
x + 2 &= \pm 3 \\
x &= 1 \text{ atau } x = -5
\end{align}
```

Tanpa nomor persamaan: `\begin{align*} ... \end{align*}`.

Fungsi bercabang:

```markdown
$$f(x) = \begin{cases}
x^2 & \text{jika } x \geq 0 \\
-x  & \text{jika } x < 0
\end{cases}$$
```

Sistem persamaan:

```markdown
$$\begin{cases} 2x + y = 5 \\ x - y = 1 \end{cases}$$
```

Satu rumus sangat panjang: `\begin{multline} ... \\ ... \end{multline}`.

## 5. Statistik & probabilitas

```markdown
$$\bar{x} = \frac{1}{n}\sum_{i=1}^{n} x_i, \qquad
s^2 = \frac{1}{n-1}\sum_{i=1}^{n}(x_i - \bar{x})^2$$

$$P(A \mid B) = \frac{P(B \mid A)\,P(A)}{P(B)}$$

$$X \sim \mathcal{N}(\mu, \sigma^2), \qquad
f(x) = \frac{1}{\sigma\sqrt{2\pi}}\,e^{-\frac{(x-\mu)^2}{2\sigma^2}}$$

$$\binom{n}{k} = \frac{n!}{k!\,(n-k)!}$$

$$\mathbb{E}[X], \quad \operatorname{Var}(X), \quad \operatorname{Cov}(X,Y)$$
```

## 6. Fisika & satuan

```markdown
$$F = ma, \qquad E = mc^2, \qquad v = \frac{\Delta s}{\Delta t}$$

Percepatan gravitasi $g = \SI{9.8}{m/s^2}$ dan massa $m = \SI{2.5}{kg}$.

Satuan saja: \si{kg.m.s^{-2}} = \si{N}.

$$\nabla \cdot \vec{E} = \frac{\rho}{\varepsilon_0}$$
```

`\SI{angka}{satuan}` memberi spasi dan format yang benar. Angka ilmiah: `\num{6.022e23}`.

## 7. Kimia

```markdown
$\ce{H2O}$, $\ce{CO2}$, $\ce{SO4^2-}$, $\ce{Fe^{3+}}$

$$\ce{2H2 + O2 -> 2H2O}$$

$$\ce{N2 + 3H2 <=> 2NH3}$$

$$\ce{CH4 + 2O2 -> CO2 + 2H2O}$$
```

`->` panah, `<=>` kesetimbangan, `v` endapan, `^` gas.

## 8. Tips tata letak

- Spasi tambahan: `\,` tipis, `\;` sedang, `\quad` lebar, `\qquad` lebih lebar.
- Beri nomor persamaan untuk dirujuk: pakai `\begin{equation} ... \tag{1} \end{equation}` atau `\label{}` dengan `\eqref{}`.
- Vektor: `\vec{v}` atau `\mathbf{v}`. Topi: `\hat{x}`. Rata-rata: `\bar{x}`.
- Garis bawah penjelasan: `\underbrace{a+b}_{\text{jumlah}}`.
- Warna di rumus: `{\color{red} x}`.
- Dolar dalam teks: `\$5`. Persen dalam rumus: `\%`.
- Dua gambar berdampingan: pakai tabel dua kolom dengan gambar `{width=100%}` di tiap sel, atau blok `minipage` lewat ```` ```{=latex} ````.
- Rumus super panjang di ponsel/slide: pecah jadi beberapa baris `align`.
