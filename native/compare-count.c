// Exact, resumable 1-Y interval counter. No allocator, floating-point counts,
// clock, I/O or libc. Build with scripts/build-compare-kernel.cjs.
#include <stdint.h>
#define N 18
#define COLS 22
#define ROWS 18
#define STACK 65536
#define MEMOS 131072
#define MAXCOUNT 0x7fffffffffffffffULL

typedef struct {
    int n;
    int a[N];
} Seq;
typedef struct {
    Seq lo, hi;
    int rem, incl;
} Interval;
typedef struct {
    Interval ch[3];
    int n, idx;
    uint64_t acc;
} Frame;
static Frame stack[STACK];
static Interval original[STACK];
static int sp, failed, base, finished;
static uint64_t total, progress, work;
static int input[2 * N];
static Seq last;
static int v[COLS][ROWS], pc[COLS][ROWS], pr[COLS][ROWS];
static int rc[COLS][ROWS], rr[COLS][ROWS], height[COLS];
static int label[COLS][ROWS], id[COLS][ROWS];
static int scratch[COLS][ROWS], scratchid[COLS][ROWS], sh[COLS];
typedef struct {
    uint64_t hash, val;
    Interval in;
} Memo;
static Memo memo[MEMOS];
static unsigned generation, stamps[MEMOS];

void *memcpy(void *d, const void *s, unsigned long n) {
    unsigned char *a = d;
    const unsigned char *b = s;
    for (unsigned long i = 0; i < n; i++)
        a[i] = b[i];
    return d;
}
void *memset(void *d, int c, unsigned long n) {
    unsigned char *a = d;
    for (unsigned long i = 0; i < n; i++)
        a[i] = (unsigned char)c;
    return d;
}
static int min(int a, int b) { return a < b ? a : b; }
static int cmp(const Seq *a, const Seq *b) {
    for (int i = 0; i < min(a->n, b->n); i++)
        if (a->a[i] != b->a[i])
            return a->a[i] < b->a[i] ? -1 : 1;
    return (a->n > b->n) - (a->n < b->n);
}
static int lcp(const Seq *a, const Seq *b) {
    int i = 0;
    while (i < min(a->n, b->n) && a->a[i] == b->a[i])
        i++;
    return i;
}
static uint64_t add(uint64_t a, uint64_t b) {
    if (a > MAXCOUNT - b) {
        failed = 1;
        return 0;
    }
    return a + b;
}
static void strip(Seq *a, int p) {
    for (int i = p; i < a->n; i++)
        a->a[i - p] = a->a[i];
    a->n -= p;
}
static void seqcopy(Seq *d, const Seq *s) {
    int n = s->n;
    d->n = n;
    for (int i = 0; i < n; i++)
        d->a[i] = s->a[i];
}
static uint64_t hashin(Interval *in) {
    uint64_t h = 1469598103934665603ULL;
    h = (h ^ in->rem) * 1099511628211ULL;
    h = (h ^ in->incl) * 1099511628211ULL;
    for (int i = 0; i < in->lo.n; i++)
        h = (h ^ in->lo.a[i]) * 1099511628211ULL;
    h = (h ^ 0xffffffffU) * 1099511628211ULL;
    for (int i = 0; i < in->hi.n; i++)
        h = (h ^ in->hi.a[i]) * 1099511628211ULL;
    return h ? h : 1;
}
static int same(Interval *a, Interval *b) {
    return a->rem == b->rem && a->incl == b->incl && cmp(&a->lo, &b->lo) == 0 &&
           cmp(&a->hi, &b->hi) == 0;
}
static int get(Interval *in, uint64_t *out) {
    if (in->hi.n > 10)
        return 0;
    uint64_t h = hashin(in);
    unsigned k = h & (MEMOS - 1);
    if (stamps[k] == generation && memo[k].hash == h && same(in, &memo[k].in)) {
        *out = memo[k].val;
        return 1;
    }
    return 0;
}
static void put(Interval *in, uint64_t val) {
    if (in->hi.n > 10 || failed)
        return;
    uint64_t h = hashin(in);
    unsigned k = h & (MEMOS - 1);
    memo[k].hash = h;
    memo[k].val = val;
    memo[k].in = *in;
    stamps[k] = generation;
}

static int mountain(Seq *s) {
    int shared = lcp(&last, s);
    for (int c = shared; c < s->n; c++) {
        v[c][0] = s->a[c];
        pc[c][0] = -1;
        pr[c][0] = 0;
        if (s->a[c] > 1)
            for (int j = c - 1; j >= 0; j--)
                if (s->a[j] < s->a[c]) {
                    pc[c][0] = j;
                    break;
                }
        int r = 0;
        while (v[c][r] > 1) {
            int p = pc[c][r], q = pr[c][r];
            if (p < 0 || q != r || r + 1 >= ROWS)
                return 0;
            int diff = v[c][r] - v[p][q], t = p, u = q;
            if (height[t] > u + 1)
                u++;
            while (t >= 0 && v[t][u] >= diff) {
                int nt = pc[t][u], nu = pr[t][u];
                t = nt;
                u = nu;
            }
            v[c][r + 1] = diff;
            pc[c][r + 1] = t;
            pr[c][r + 1] = u;
            r++;
        }
        height[c] = r + 1;
        for (int row = 0; row <= r; row++) {
            if (row == 0 && s->a[c] <= 1) {
                rc[c][row] = -1;
                rr[c][row] = 0;
            } else if (pc[c][row] >= 0 && pr[c][row] == row) {
                rc[c][row] = pc[c][row];
                rr[c][row] = row;
            } else {
                if (row == 0)
                    return 0;
                int p = pc[c][row - 1], q = pr[c][row - 1];
                if (p >= 0 && height[p] > q + 1 && q + 1 <= row) {
                    int t = p, u = q + 1;
                    while (u == row) {
                        int nt = rc[t][u], nu = rr[t][u];
                        t = nt;
                        u = nu;
                    }
                    rc[c][row] = t;
                    rr[c][row] = u;
                } else {
                    rc[c][row] = p;
                    rr[c][row] = q;
                }
            }
        }
    }
    last = *s;
    return 1;
}

// Keep the raw ancestry test separate: the canonical mountain's parent
// shortcuts are NOT equivalent for detecting skipped towers.
static int skipped_tower(Seq *s) {
    int a[N], p[N], prev[N], next[N], np[N], col[ROWS], len = 1, hasprev = 0;
    for (int i = 0; i < s->n; i++) {
        a[i] = s->a[i];
        p[i] = -1;
    }
    col[0] = a[s->n - 1];
    for (int row = 0; row < ROWS; row++) {
        int any = 0;
        for (int i = 0; i < s->n; i++) {
            int parent = -1;
            if (a[i] > 1)
                for (int j = i - 1; j >= 0; j--)
                    if (a[j] > 0 && a[j] < a[i]) {
                        if (!hasprev) {
                            parent = j;
                            break;
                        }
                        int ancestor = p[i];
                        while (ancestor != -1 && ancestor > j)
                            ancestor = prev[ancestor];
                        if (ancestor == j) {
                            parent = j;
                            break;
                        }
                    }
            np[i] = parent;
            next[i] = parent < 0 ? 0 : a[i] - a[parent];
            if (parent >= 0)
                any = 1;
        }
        if (!any || !next[s->n - 1])
            break;
        if (len >= ROWS)
            return 0;
        col[len++] = next[s->n - 1];
        for (int i = 0; i < s->n; i++) {
            prev[i] = p[i];
            p[i] = np[i];
            a[i] = next[i];
        }
        hasprev = 1;
    }
    if (len < 3 || col[len - 1] != 1)
        return 0;
    for (int i = len - 2; i >= 1; i--)
        if (col[i] != 2 * col[i + 1])
            return 0;
    int b = prev[s->n - 1];
    return b > 0 && s->n - 1 - b >= 2 && s->a[b - 1] < s->a[b];
}

static int fs(Seq *s, int maxlen, Seq *out) {
    int L = s->n;
    if (L == 2 && s->a[0] == 1 && s->a[1] == 3) {
        int count = 0;
        for (int k = 1; k <= base; k++) {
            out[count].n = min(k + 1, maxlen);
            int val = 1;
            for (int i = 0; i < out[count].n; i++) {
                out[count].a[i] = val;
                val *= 2;
            }
            count++;
            if (out[count - 1].n >= maxlen)
                break;
        }
        return count;
    }
    if (!mountain(s)) {
        failed = 1;
        return 0;
    }
    int top = height[L - 1] - 1, removed = v[L - 1][top] == 1;
    if (removed)
        top--;
    if (top < 0) {
        failed = 1;
        return 0;
    }
    int root = pc[L - 1][top], rootrow = pr[L - 1][top];
    if (root < 0 || rootrow != top || v[L - 1][top] - v[root][rootrow] > 1) {
        failed = 1;
        return 0;
    }
    int bad = L - 1 - root, skipped = 0;
    if (height[L - 1] >= 3 && v[L - 1][height[L - 1] - 1] == 1 && bad >= 2) {
        int pow = 1;
        for (int i = height[L - 1] - 2; i >= 1; i--)
            if (v[L - 1][i] != 2 * v[L - 1][i + 1])
                pow = 0;
        if (pow)
            skipped = skipped_tower(s);
    }
    int nextid = 0;
    for (int c = root; c < L; c++)
        for (int r = 0; r < height[c]; r++) {
            if (c == root)
                label[c][r] = r + 1;
            else if (c < root || (r == 0 && v[c][0] <= 1))
                label[c][r] = 0;
            else
                label[c][r] = rc[c][r] < root ? 0 : label[rc[c][r]][rr[c][r]];
            id[c][r] = (c > root) ? nextid++ : 0;
            if (c == root || c == L - 1)
                id[c][r] = label[c][r];
        }
    last.n = L - 1;
    height[L - 1] = top + 1;
    if (removed) {
        int p = pc[L - 1][top], q = pr[L - 1][top];
        pc[L - 1][top] = pc[p][q];
        pr[L - 1][top] = pr[p][q];
    }
    for (int r = 0; r <= top; r++)
        v[L - 1][r]--;
    for (int r = label[root][rootrow]; r < height[root]; r++) {
        int j = height[L - 1]++;
        v[L - 1][j] = v[root][r];
        pc[L - 1][j] = pc[root][r];
        pr[L - 1][j] = pr[root][r];
        rc[L - 1][j] = root;
        rr[L - 1][j] = r;
        label[L - 1][j] = label[root][r];
        id[L - 1][j] = label[root][r];
    }
    int row0[COLS], len = L, count = 0;
    for (int c = 0; c < L; c++) {
        sh[c] = height[c];
        row0[c] = v[c][0];
    }
    if (skipped) {
        out[count].n = len;
        for (int i = 0; i < len; i++)
            out[count].a[i] = row0[i];
        count++;
        if (len >= maxlen || base == 1)
            return count;
    }
    int copies = skipped ? base - 1 : base;
    for (int copy = 0; copy < copies; copy++) {
        int hit = 0;
        for (int source = root + 1; source < L; source++) {
            if (len >= maxlen + 1 + (skipped ? 0 : 1)) {
                hit = 1;
                break;
            }
            int c = len, rows = 0;
            for (int sr = 0; sr < height[source]; sr++) {
                int p = pc[source][sr], q = pr[source][sr];
                if (v[source][sr] <= 1 && sr > 0) {
                    p = rc[source][sr];
                    q = rr[source][sr];
                    while (p >= 0 && v[p][q] > 1) {
                        int nt = rc[p][q], nu = rr[p][q];
                        p = nt;
                        q = nu;
                    }
                }
                int end = sr;
                if (label[source][sr] > 0) {
                    int ref = rc[source][sr] + bad * (copy + 1),
                        refid = id[rc[source][sr]][rr[source][sr]], idx = 0;
                    while (idx + 1 < sh[ref] &&
                           (ref < L ? id[ref][idx + 1] : scratchid[ref][idx + 1]) <= refid)
                        idx++;
                    end = idx + sr - rr[source][sr];
                }
                int shifted = p >= root ? c + p - source : p;
                for (; rows <= end; rows++) {
                    if (rows >= ROWS) {
                        failed = 1;
                        return 0;
                    }
                    scratch[c][rows] = v[source][sr];
                    scratchid[c][rows] = id[source][sr];
                    pc[c][rows] = shifted;
                    pr[c][rows] = shifted >= 0 ? min(rows, sh[shifted] - 1) : 0;
                }
            }
            sh[c] = rows;
            for (int r = rows - 2; r >= 0; r--)
                scratch[c][r] = scratch[c][r + 1] + (pc[c][r] < L ? v[pc[c][r]][pr[c][r]]
                                                                  : scratch[pc[c][r]][pr[c][r]]);
            row0[len++] = scratch[c][0];
        }
        int size = skipped ? len : len - 1;
        out[count].n = size;
        for (int i = 0; i < size; i++)
            out[count].a[i] = row0[i];
        count++;
        if (hit || size >= maxlen)
            break;
    }
    return count;
}

static int root_label(int c, int r, int root) {
    while (c > root) {
        if (r == 0 && v[c][r] <= 1)
            return 0;
        int nc = rc[c][r], nr = rr[c][r];
        c = nc;
        r = nr;
    }
    return c == root ? r + 1 : 0;
}

static int tail_upper(Seq *s) {
    int lastpos = s->n - 1;
    for (int p = lastpos - 1; p >= 0; p--)
        if (s->a[p] < s->a[lastpos]) {
            if (s->a[lastpos] - s->a[p] == 1) {
                int unit = lastpos - p == 1;
                return (unit ? s->a[p] : s->a[p + 1]) - (unit && base == 2);
            }
            break;
        }
    if (!mountain(s))
        return -1;
    int lastcol = s->n - 1, top = height[lastcol] - 1;
    if (v[lastcol][top] == 1)
        top--;
    if (top < 0)
        return -1;
    int root = pc[lastcol][top], rootrow = pr[lastcol][top];
    if (root < 0 || rootrow != top || v[lastcol][top] - v[root][rootrow] > 1)
        return -1;
    if (height[lastcol] == 2 && v[lastcol][1] == 1) {
        int unit = lastcol - root == 1;
        return (unit ? s->a[root] : s->a[root + 1]) - (unit && base == 2);
    }
    int lv[ROWS], lp[ROWS], lq[ROWS], lc[ROWS], lr[ROWS], labels[ROWS], len = top + 1;
    for (int r = 0; r <= top; r++) {
        lv[r] = v[lastcol][r] - 1;
        lp[r] = pc[lastcol][r];
        lq[r] = pr[lastcol][r];
        lc[r] = rc[lastcol][r];
        lr[r] = rr[lastcol][r];
        labels[r] = root_label(lastcol, r, root);
    }
    if (top < height[lastcol] - 1) {
        int p = lp[top], q = lq[top];
        lp[top] = pc[p][q];
        lq[top] = pr[p][q];
    }
    for (int r = rootrow + 1; r < height[root]; r++) {
        lv[len] = v[root][r];
        lp[len] = pc[root][r];
        lq[len] = pr[root][r];
        lc[len] = root;
        lr[len] = r;
        labels[len++] = r + 1;
    }
    int source = root + 1, rows = 0, sum = 0, previous = 0, bottom = 0;
    int count = source == lastcol ? len : height[source];
    for (int r = 0; r < count; r++) {
        int value = source == lastcol ? lv[r] : v[source][r];
        int p = source == lastcol ? lp[r] : pc[source][r];
        int q = source == lastcol ? lq[r] : pr[source][r];
        int ref = source == lastcol ? lc[r] : rc[source][r];
        int refrow = source == lastcol ? lr[r] : rr[source][r];
        if (value <= 1 && r > 0) {
            p = ref;
            q = refrow;
            while (p >= 0 && v[p][q] > 1) {
                int nc = rc[p][q], nr = rr[p][q];
                p = nc;
                q = nr;
            }
        }
        int end = r, no = source == lastcol ? labels[r] : root_label(source, r, root);
        if (no > 0) {
            int refid = refrow + 1, idx = 0;
            while (idx + 1 < len && labels[idx + 1] <= refid)
                idx++;
            end = idx + r - refrow;
        }
        int shifted = p >= root ? lastcol + 1 + p - source : p;
        for (; rows <= end; rows++) {
            sum += previous;
            previous = shifted == lastcol
                           ? lv[min(rows, len - 1)]
                           : (shifted >= 0 ? v[shifted][min(rows, height[shifted] - 1)] : 0);
            bottom = value;
        }
    }
    return bottom + sum - (lastcol - root == 1 && base == 2);
}

static int prepare(Interval *in, uint64_t *value) {
    for (;;) {
        int common = lcp(&in->lo, &in->hi);
        if (in->rem <= 0 || common >= in->rem ||
            (common == min(in->lo.n, in->hi.n) ? in->lo.n >= in->hi.n
                                               : in->lo.a[common] >= in->hi.a[common])) {
            *value = 0;
            return 1;
        }
        if (common == in->rem - 1) {
            int low = in->lo.n > common ? in->lo.a[common] : 0;
            int high = in->hi.a[common] - ((in->hi.n == in->rem && !in->incl) ? 1 : 0);
            *value = high > low ? (uint64_t)(high - low) : 0;
            return 1;
        }
        int cut = -1;
        for (int p = min(common, in->hi.n - 1); p >= 1; p--)
            if (in->hi.a[p] == 1 && (in->lo.n == p || in->lo.a[p] == 1)) {
                cut = p;
                break;
            }
        if (cut >= 0) {
            strip(&in->lo, cut);
            strip(&in->hi, cut);
            in->rem -= cut;
            continue;
        }
        if (in->hi.n == in->rem - 1 && common == in->rem - 2) {
            int low = in->lo.n > common ? in->lo.a[common] : 0, high = in->hi.a[common];
            if (high - low > 1 && high - low <= 32) {
                Seq candidate = in->hi;
                uint64_t sum = 0;
                int supported = 1;
                for (int n = low + 1; n <= high; n++) {
                    int upper = 0;
                    if (n > 1) {
                        candidate.a[common] = n;
                        upper = tail_upper(&candidate);
                        if (upper < 0) {
                            supported = 0;
                            break;
                        }
                    }
                    int subtract = n == low + 1 && in->lo.n >= in->rem ? in->lo.a[in->rem - 1] : 0;
                    sum += 1 + (upper > subtract ? upper - subtract : 0);
                }
                if (supported) {
                    *value = sum - (in->incl ? 0 : 1);
                    return 1;
                }
            }
            if (in->lo.n >= in->rem - 1 && in->lo.a[in->rem - 2] == high - 1 && high >= 2) {
                int upper = tail_upper(&in->hi);
                if (upper >= 0) {
                    int lowval = in->lo.n >= in->rem ? in->lo.a[in->rem - 1] : 0;
                    *value = (upper > lowval ? upper - lowval : 0) + (in->incl ? 1 : 0);
                    return 1;
                }
            }
        }
        if (get(in, value))
            return 1;
        if (sp >= STACK) {
            failed = 1;
            *value = 0;
            return 1;
        }
        Frame *f = &stack[sp];
        f->idx = 0;
        f->n = 0;
        f->acc = 0;
        if (in->hi.n <= 10)
            original[sp] = *in;
        else
            original[sp].hi.n = 11;
        Seq pre = in->hi;
        pre.n--;
        if (pre.n > 0 && common < pre.n) {
            f->ch[0] = (Interval){in->lo, pre, in->rem, 1};
            f->ch[1] = (Interval){pre, in->hi, in->rem, in->incl};
            f->n = 2;
            sp++;
            return 0;
        }
        int lastval = in->hi.a[in->hi.n - 1];
        if (lastval <= 1) {
            *value = in->incl && in->hi.n <= in->rem;
            put(in, *value);
            return 1;
        }
        Seq down = in->hi;
        down.a[down.n - 1]--;
        if (in->lo.n <= pre.n || in->lo.a[pre.n] < lastval - 1) {
            f->ch[0] = (Interval){in->lo, down, in->rem, 1};
            f->ch[1] = (Interval){down, in->hi, in->rem, in->incl};
            f->n = 2;
            sp++;
            return 0;
        }
        Seq batch[3];
        int n = fs(&in->hi, in->rem, batch);
        Seq prev = pre;
        f->acc = in->incl && in->hi.n <= in->rem;
        for (int i = 0; i < n; i++) {
            if (cmp(&in->lo, &batch[i]) < 0) {
                Seq low = cmp(&in->lo, &prev) > 0 ? in->lo : prev;
                f->ch[f->n++] = (Interval){low, batch[i], in->rem, i + 1 < base};
            }
            prev = batch[i];
        }
        if (!f->n) {
            *value = f->acc;
            put(in, *value);
            return 1;
        }
        progress = add(progress, f->acc);
        sp++;
        return 0;
    }
}


// ---- +N selection: ordered walk traversal over the same FS partition ----
// Mirrors the JS bounded descent (ordinal_walk_create_advancer): each
// selection level derives the ordered children of its interval exactly like
// prepare(), counts a child exactly (or early-aborts once its partial count
// reaches the remaining steps), skips it when the requested rank lies beyond
// it, and descends into the child containing the rank. Leaves materialize the
// exact sequence at that rank.
typedef struct {
    Seq slo, shi;
    Seq prefix;
    int rem, incl;
    uint64_t remK;
    Seq b[3];
    const Seq *clo[3], *chi[3];
    int8_t cincl[3];
    int n, idx;
    int hasSelf;
    int derived;
} SelFrame;
#define SELSTACK 192
static SelFrame selstack[SELSTACK];
static int selsp, sel_mode, sel_state;
static uint64_t sel_consumed, sel_capsteps;
static Seq sel_result;
static uint64_t sel_stopat;
static int sel_child_exceeded, sel_child_ready;
static uint64_t sel_childval;

static void sel_cap(uint64_t extra) {
    sel_state = 2;
    sel_capsteps = add(sel_consumed, extra);
    selsp--;
}
static void sel_emit(const Seq *prefix, const Seq *head, int headn, int e1, int has1,
                     int e2, int has2) {
    int len = prefix->n + headn + (has1 ? 1 : 0) + (has2 ? 1 : 0);
    if (len > N) {
        failed = 1;
        return;
    }
    int k = 0;
    for (int i = 0; i < prefix->n; i++)
        sel_result.a[k++] = prefix->a[i];
    for (int i = 0; i < headn; i++)
        sel_result.a[k++] = head->a[i];
    if (has1)
        sel_result.a[k++] = e1;
    if (has2)
        sel_result.a[k++] = e2;
    sel_result.n = len;
    sel_state = 1;
    selsp--;
}
static void sel_derive(SelFrame *sf) {
    sf->derived = 1;
    const Seq *lo = &sf->slo, *hi = &sf->shi;
    int rem = sf->rem, incl = sf->incl;
    for (;;) {
        if (rem <= 0 || cmp(lo, hi) >= 0) {
            sel_cap(0);
            return;
        }
        int common = lcp(lo, hi);
        if (common >= rem) {
            sel_cap(0);
            return;
        }
        if (common == rem - 1) {
            int loVal = lo->n > common ? lo->a[common] : 0;
            int hiVal = hi->a[common];
            int upper = (hi->n == rem && !incl) ? hiVal - 1 : hiVal;
            uint64_t cnt = upper > loVal ? (uint64_t)(upper - loVal) : 0;
            if (sf->remK <= cnt)
                sel_emit(&sf->prefix, hi, common, loVal + (int)sf->remK, 1, 0, 0);
            else
                sel_cap(cnt);
            return;
        }
        int cut = -1;
        for (int p = min(common, hi->n - 1); p >= 1; p--)
            if (hi->a[p] == 1 && (lo->n == p || lo->a[p] == 1)) {
                cut = p;
                break;
            }
        if (cut >= 0) {
            if (sf->prefix.n + cut > N) {
                failed = 1;
                return;
            }
            for (int i = 0; i < cut; i++)
                sf->prefix.a[sf->prefix.n++] = hi->a[i];
            strip(&sf->slo, cut);
            strip(&sf->shi, cut);
            sf->rem -= cut;
            rem = sf->rem;
            continue;
        }
        if (hi->n == rem - 1 && hi->a[hi->n - 1] >= 2 && common == rem - 2) {
            int v = hi->a[rem - 2];
            int loTail = lo->n >= rem - 1 ? lo->a[rem - 2] : 0;
            if (loTail == v - 1) {
                int upper = tail_upper((Seq *)hi);
                if (upper >= 0) {
                    int loVal = lo->n >= rem ? lo->a[rem - 1] : 0;
                    uint64_t sub = upper > loVal ? (uint64_t)(upper - loVal) : 0;
                    uint64_t totalHere = sub + (uint64_t)(incl ? 1 : 0);
                    if (sf->remK <= sub)
                        sel_emit(&sf->prefix, hi, rem - 2, v - 1, 1,
                                 loVal + (int)sf->remK, 1);
                    else if (sf->remK <= totalHere)
                        sel_emit(&sf->prefix, hi, hi->n, 0, 0, 0, 0);
                    else
                        sel_cap(totalHere);
                    return;
                }
            }
        }
        if (hi->n >= 2) {
            Seq pre;
            seqcopy(&pre, hi);
            pre.n--;
            if (cmp(lo, &pre) < 0) {
                sf->b[0] = pre;
                sf->clo[0] = lo;
                sf->chi[0] = &sf->b[0];
                sf->cincl[0] = 1;
                sf->clo[1] = &sf->b[0];
                sf->chi[1] = hi;
                sf->cincl[1] = (int8_t)incl;
                sf->n = 2;
                sf->hasSelf = 0;
                return;
            }
        }
        int vLast = hi->a[hi->n - 1];
        if (vLast <= 1) {
            int cnt = (incl && hi->n <= rem) ? 1 : 0;
            if (sf->remK <= (uint64_t)cnt)
                sel_emit(&sf->prefix, hi, hi->n, 0, 0, 0, 0);
            else
                sel_cap((uint64_t)cnt);
            return;
        }
        Seq sd;
        seqcopy(&sd, hi);
        sd.a[sd.n - 1]--;
        if (cmp(lo, &sd) < 0) {
            sf->b[0] = sd;
            sf->clo[0] = lo;
            sf->chi[0] = &sf->b[0];
            sf->cincl[0] = 1;
            sf->clo[1] = &sf->b[0];
            sf->chi[1] = hi;
            sf->cincl[1] = (int8_t)incl;
            sf->n = 2;
            sf->hasSelf = 0;
            return;
        }
        int nb = fs((Seq *)hi, rem, sf->b);
        sf->hasSelf = (incl && hi->n <= rem) ? 1 : 0;
        int cn = 0;
        for (int i = 0; i < nb; i++) {
            if (cmp(lo, &sf->b[i]) < 0) {
                const Seq *low = i == 0 ? lo
                                        : (cmp(lo, &sf->b[i - 1]) > 0 ? lo : &sf->b[i - 1]);
                sf->clo[cn] = low;
                sf->chi[cn] = &sf->b[i];
                sf->cincl[cn] = (int8_t)(i + 1 < base);
                cn++;
            }
        }
        sf->n = cn;
        if (!cn) {
            if (sf->hasSelf && sf->remK == 1)
                sel_emit(&sf->prefix, hi, hi->n, 0, 0, 0, 0);
            else
                sel_cap(sf->hasSelf ? 1 : 0);
        }
        return;
    }
}
// Descend into child i of sf: the frame is replaced in place, so selection
// depth stays bounded by the descent depth.
static void sel_push_child(SelFrame *sf, int i) {
    const Seq *clo = sf->clo[i], *chi = sf->chi[i];
    int rem = sf->rem, incl = sf->cincl[i];
    uint64_t remK = sf->remK;
    SelFrame *nxt = &selstack[selsp - 1];
    seqcopy(&nxt->slo, clo);
    seqcopy(&nxt->shi, chi);
    seqcopy(&nxt->prefix, &sf->prefix);
    nxt->rem = rem;
    nxt->incl = incl;
    nxt->remK = remK;
    nxt->derived = 0;
    nxt->n = 0;
    nxt->idx = 0;
    nxt->hasSelf = 0;
}

// Ordered child derivation for work partitioning (never used for counting).
#define CHMAX 4
static Seq childlo[CHMAX], childhi[CHMAX], childfs[CHMAX];
static int8_t childincl[CHMAX];
static int derive_children(int loN, int hiN, int rem, int incl) {
    Seq lo = {.n = loN}, hi = {.n = hiN};
    for (int i = 0; i < loN; i++)
        lo.a[i] = input[i];
    for (int i = 0; i < hiN; i++)
        hi.a[i] = input[N + i];
    int cn = 0;
    if (rem <= 0 || cmp(&lo, &hi) >= 0)
        return 0;
    int common = lcp(&lo, &hi);
    if (common >= rem)
        return 0;
    if (common == rem - 1)
        return 0;
    int cut = -1;
    for (int p = min(common, hi.n - 1); p >= 1; p--)
        if (hi.a[p] == 1 && (lo.n == p || lo.a[p] == 1)) {
            cut = p;
            break;
        }
    if (cut >= 0)
        return -1;
    if (hi.n >= 2) {
        Seq pre;
        seqcopy(&pre, &hi);
        pre.n--;
        if (cmp(&lo, &pre) < 0) {
            childlo[0] = lo;
            childhi[0] = pre;
            childincl[0] = 1;
            childlo[1] = pre;
            childhi[1] = hi;
            childincl[1] = (int8_t)incl;
            return 2;
        }
    }
    int vLast = hi.a[hi.n - 1];
    if (vLast <= 1)
        return 0;
    Seq sd;
    seqcopy(&sd, &hi);
    sd.a[sd.n - 1]--;
    if (cmp(&lo, &sd) < 0) {
        childlo[0] = lo;
        childhi[0] = sd;
        childincl[0] = 1;
        childlo[1] = sd;
        childhi[1] = hi;
        childincl[1] = (int8_t)incl;
        return 2;
    }
    int nb = fs(&hi, rem, childfs);
    for (int i = 0; i < nb; i++) {
        if (cmp(&lo, &childfs[i]) < 0) {
            childlo[cn] = (i == 0 || cmp(&lo, &childfs[i - 1]) > 0) ? lo : childfs[i - 1];
            childhi[cn] = childfs[i];
            childincl[cn] = (int8_t)(i + 1 < base);
            cn++;
        }
    }
    if (cn > 0 && incl && hi.n <= rem) {
        childlo[cn] = childfs[nb - 1];
        childhi[cn] = hi;
        childincl[cn] = 1;
        cn++;
    }
    return cn;
}

static Seq rootLo, rootHi;

__attribute__((export_name("input"))) int *getinput(void) { return input; }
__attribute__((export_name("init"))) int init(int loN, int hiN, int rem, int b, int incl) {
    sp = 0;
    failed = 0;
    base = b;
    finished = 0;
    total = progress = work = 0;
    last.n = 0;
    generation++;
    if (!generation) {
        memset(stamps, 0, sizeof(stamps));
        generation = 1;
    }
    if (loN < 0 || hiN < 1 || loN > N || hiN > N || rem < 2 || rem > 15 || b < 2 || b > 3) {
        failed = 1;
        return -1;
    }
    Interval in = {.lo.n = loN, .hi.n = hiN, .rem = rem, .incl = incl};
    for (int i = 0; i < loN; i++)
        in.lo.a[i] = input[i];
    for (int i = 0; i < hiN; i++)
        in.hi.a[i] = input[N + i];
    uint64_t val = 0;
    if (prepare(&in, &val)) {
        total = progress = val;
        finished = 1;
    }
    return failed ? -1 : finished;
}
__attribute__((export_name("step"))) int step(int budget) {
    while (!failed && !finished && budget-- > 0) {
        work++;
        Frame *f = &stack[sp - 1];
        if (f->idx == f->n) {
            uint64_t val = f->acc;
            put(&original[sp - 1], val);
            sp--;
            if (sp)
                stack[sp - 1].acc = add(stack[sp - 1].acc, val);
            else {
                total = val;
                finished = 1;
            }
            continue;
        }
        Interval *in = &f->ch[f->idx++];
        uint64_t val = 0;
        if (prepare(in, &val)) {
            f->acc = add(f->acc, val);
            progress = add(progress, val);
        }
    }
    return failed ? -1 : finished;
}
__attribute__((export_name("count"))) uint64_t count(void) {
    if (sel_mode)
        return sel_consumed;
    return finished ? total : progress;
}
__attribute__((export_name("work"))) uint64_t getwork(void) { return work; }

// ---- advance (+N steps) exports ----
__attribute__((export_name("init_advance"))) int init_advance(int loN, int hiN, int rem,
                                                              int b, long long steps,
                                                              int incl) {
    sp = 0;
    selsp = 0;
    failed = 0;
    base = b;
    finished = 0;
    sel_stopat = 0;
    sel_child_exceeded = 0;
    sel_child_ready = 0;
    total = progress = work = 0;
    last.n = 0;
    generation++;
    if (!generation) {
        memset(stamps, 0, sizeof(stamps));
        generation = 1;
    }
    if (loN < 0 || hiN < 1 || loN > N || hiN > N || rem < 2 || rem > 15 || b < 2 || b > 3 ||
        steps < 1 || (unsigned long long)steps > 0x7fffffffffffffffULL) {
        failed = 1;
        return -1;
    }
    rootLo.n = loN;
    for (int i = 0; i < loN; i++)
        rootLo.a[i] = input[i];
    rootHi.n = hiN;
    for (int i = 0; i < hiN; i++)
        rootHi.a[i] = input[N + i];
    SelFrame *sf = &selstack[0];
    sf->slo = rootLo;
    sf->shi = rootHi;
    sf->prefix.n = 0;
    sf->rem = rem;
    sf->incl = incl;
    sf->remK = (uint64_t)steps;
    sf->derived = 0;
    sf->n = 0;
    sf->idx = 0;
    sf->hasSelf = 0;
    selsp = 1;
    sel_mode = 1;
    sel_state = 0;
    sel_consumed = 0;
    sel_capsteps = 0;
    sel_result.n = 0;
    return 0;
}
__attribute__((export_name("advance_step"))) int advance_step(int budget) {
    if (!sel_mode || failed)
        return -1;
    if (sel_state != 0)
        return sel_state;
    while (!failed && sel_state == 0 && budget-- > 0) {
        work++;
        if (sp > 0) {
            // Counting DFS for the current selection child (same iteration as
            // the count-mode step loop, with the rank-based early abort).
            Frame *f = &stack[sp - 1];
            if (f->idx == f->n) {
                uint64_t val = f->acc;
                put(&original[sp - 1], val);
                sp--;
                if (sp)
                    stack[sp - 1].acc = add(stack[sp - 1].acc, val);
                else {
                    sel_childval = val;
                    sel_child_ready = 1;
                }
                continue;
            }
            Interval *in = &f->ch[f->idx++];
            uint64_t val = 0;
            if (prepare(in, &val)) {
                f->acc = add(f->acc, val);
                progress = add(progress, val);
                if (sel_stopat && progress >= sel_stopat) {
                    sel_child_exceeded = 1;
                    sel_stopat = 0;
                    sp = 0;
                }
            }
            continue;
        }
        if (selsp == 0) {
            failed = 1;
            break;
        }
        SelFrame *sf = &selstack[selsp - 1];
        if (sel_child_exceeded) {
            sel_child_exceeded = 0;
            sel_push_child(sf, sf->idx - 1);
            continue;
        }
        if (sel_child_ready) {
            sel_child_ready = 0;
            sel_stopat = 0;
            uint64_t val = sel_childval;
            if (sf->remK <= val) {
                sel_push_child(sf, sf->idx - 1);
                continue;
            }
            sf->remK -= val;
            sel_consumed = add(sel_consumed, val);
            continue;
        }
        if (!sf->derived) {
            sel_derive(sf);
            continue;
        }
        if (sf->idx < sf->n) {
            // A last child with no self endpoint covers the rest of the rank
            // exactly; descend without spending a full count on it.
            if (sf->idx >= 1 && sf->idx == sf->n - 1 && !sf->hasSelf) {
                sel_push_child(sf, sf->idx);
                continue;
            }
            Interval child;
            child.lo = *sf->clo[sf->idx];
            child.hi = *sf->chi[sf->idx];
            child.rem = sf->rem;
            child.incl = sf->cincl[sf->idx];
            sf->idx++;
            sel_stopat = add(progress, sf->remK);
            if (failed)
                break;
            uint64_t val = 0;
            if (prepare(&child, &val)) {
                sel_stopat = 0;
                if (sf->remK <= val) {
                    sel_push_child(sf, sf->idx - 1);
                } else {
                    sf->remK -= val;
                    sel_consumed = add(sel_consumed, val);
                }
            }
            continue;
        }
        if (sf->hasSelf) {
            if (sf->remK == 1)
                sel_emit(&sf->prefix, &sf->shi, sf->shi.n, 0, 0, 0, 0);
            else
                sel_cap(1);
        } else {
            sel_cap(0);
        }
    }
    if (failed)
        return -1;
    return sel_state;
}
__attribute__((export_name("advance_count"))) uint64_t advance_count(void) {
    return sel_consumed;
}
__attribute__((export_name("advance_cap"))) uint64_t advance_cap(void) {
    return sel_capsteps;
}
static int advanceout[N + 1];
__attribute__((export_name("advance_out"))) int *advance_out(void) {
    advanceout[0] = sel_result.n;
    for (int i = 0; i < sel_result.n; i++)
        advanceout[1 + i] = sel_result.a[i];
    return advanceout;
}

// ---- children export for work partitioning ----
__attribute__((export_name("children"))) int children(int loN, int hiN, int rem, int b,
                                                     int incl) {
    base = b;
    return derive_children(loN, hiN, rem, incl);
}
__attribute__((export_name("childlo"))) Seq *getchildlo(void) { return childlo; }
__attribute__((export_name("childhi"))) Seq *getchildhi(void) { return childhi; }
__attribute__((export_name("childincl"))) int8_t *getchildincl(void) { return childincl; }

static Seq debugout[3];
__attribute__((export_name("debugfs"))) int debugfs(int n, int m, int b) {
    Seq s = {.n = n};
    for (int i = 0; i < n; i++)
        s.a[i] = input[i];
    base = b;
    return fs(&s, m, debugout);
}
__attribute__((export_name("debugout"))) Seq *getdebugout(void) { return debugout; }
