"""Biểu đồ Plotly. Quy tắc: 1 trục tung cho mỗi biểu đồ (giá và hoa hồng vẽ riêng),
màu gắn cố định với từng sản phẩm, đường mảnh 2px, rê chuột để xem số liệu."""

from __future__ import annotations

import pandas as pd
import plotly.graph_objects as go

# Bảng màu phân loại (thứ tự cố định, đã kiểm tra an toàn cho người mù màu)
SERIES = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"]
OTHER = "#b3b3b3"
TEXT_2 = "#666666"
CRITICAL = "#dc3c3d"
GRID = "#ececec"


def color_map(all_item_ids: list[str]) -> dict[str, str]:
    """Màu đi theo sản phẩm (không theo thứ hạng): sản phẩm thứ 9 trở đi dùng xám."""
    ids = sorted(str(i) for i in all_item_ids)
    return {i: (SERIES[k] if k < len(SERIES) else OTHER) for k, i in enumerate(ids)}


def _layout(fig: go.Figure, title: str, y_title: str, y_suffix: str = "", height: int = 380) -> go.Figure:
    fig.update_layout(
        title=dict(text=title, font=dict(size=15)),
        template="plotly_white",
        height=height,
        margin=dict(l=10, r=10, t=50, b=10),
        hovermode="x unified",
        # chú thích nằm dưới biểu đồ để không đè lên tiêu đề khi có nhiều dòng
        legend=dict(orientation="h", yanchor="top", y=-0.12, xanchor="left", x=0),
        font=dict(size=12),
    )
    fig.update_yaxes(title=y_title, ticksuffix=y_suffix, tickformat=",.0f" if not y_suffix.strip() == "%" else ".1f",
                     gridcolor=GRID, zeroline=False, rangemode="tozero" if y_suffix.strip() == "%" else "normal")
    fig.update_xaxes(tickformat="%d/%m", hoverformat="%d/%m/%Y", gridcolor=GRID, showspikes=True, spikemode="across", spikethickness=1, spikecolor="#999",
                     spikedash="dot")
    return fig


def price_chart(daily: pd.DataFrame, fake: pd.DataFrame, name: str) -> go.Figure:
    fig = go.Figure()
    # Dữ liệu thưa (changes_only) → giá gạch chỉ biết ở vài ngày: vẽ dạng chấm thay vì đường
    dense = daily["observed"].mean() > 0.5 if len(daily) else True
    fig.add_trace(go.Scatter(
        x=daily.index, y=daily["original_price"], name="Giá gạch (giá gốc hiển thị)",
        mode="lines" if dense else "markers",
        line=dict(color=OTHER, width=1.5, dash="dot", shape="hv"),
        marker=dict(color=OTHER, size=7, symbol="line-ew-open", line=dict(width=2, color=OTHER)),
        hovertemplate="%{y:,.0f} ₫<extra>Giá gạch</extra>",
    ))
    fig.add_trace(go.Scatter(
        x=daily.index, y=daily["price"], name="Giá bán", mode="lines",
        line=dict(color=SERIES[0], width=2, shape="hv"),
        hovertemplate="%{y:,.0f} ₫<extra>Giá bán</extra>",
    ))
    fl = daily[daily["flash_sale"]]
    if not fl.empty:
        fig.add_trace(go.Scatter(
            x=fl.index, y=fl["price"], name="Ngày flash sale", mode="markers",
            marker=dict(color=SERIES[1], size=8, line=dict(color="white", width=2)),
            hovertemplate="Flash sale<extra></extra>",
        ))
    if not fake.empty:
        fig.add_trace(go.Scatter(
            x=fake["drop_date"], y=fake["price_after_drop"], name="⚠ Nghi giảm giá ảo", mode="markers",
            marker=dict(color=CRITICAL, size=12, symbol="triangle-down", line=dict(color="white", width=2)),
            customdata=fake[["peak_price", "baseline_price"]].values,
            hovertemplate="⚠ Trước đó bị đẩy lên %{customdata[0]:,.0f} ₫; giá thường %{customdata[1]:,.0f} ₫"
                          "<extra></extra>",
        ))
    p = daily["price"].dropna()
    if not p.empty:
        fig.add_hline(y=p.min(), line=dict(color=TEXT_2, width=1, dash="dot"),
                      annotation_text=f"Thấp nhất {p.min():,.0f} ₫", annotation_position="bottom right",
                      annotation_font=dict(color=TEXT_2, size=11))
    return _layout(fig, f"Lịch sử giá — {name}", "Giá (₫)", " ₫")


def commission_rate_chart(dc: pd.DataFrame, name: str) -> go.Figure:
    fig = go.Figure()
    fig.add_trace(go.Bar(
        x=dc.index, y=dc["seller_rate_pct"], name="% HH người bán (Xtra)", marker_color=SERIES[0],
        marker_line=dict(color="white", width=1), hovertemplate="%{y:.2f}%<extra>Người bán</extra>",
    ))
    fig.add_trace(go.Bar(
        x=dc.index, y=dc["shopee_rate_pct"], name="% HH sàn", marker_color=SERIES[1],
        marker_line=dict(color="white", width=1), hovertemplate="%{y:.2f}%<extra>Sàn</extra>",
    ))
    fig.update_layout(barmode="stack", bargap=0.15)
    return _layout(fig, f"Tỷ lệ hoa hồng theo ngày — {name}", "% trên giá bán", "%")


def commission_vnd_chart(dc: pd.DataFrame, name: str) -> go.Figure:
    fig = go.Figure()
    fig.add_trace(go.Scatter(
        x=dc.index, y=dc["commission"], name="Hoa hồng/đơn", mode="lines",
        line=dict(color=SERIES[0], width=2, shape="hv"),
        hovertemplate="%{y:,.0f} ₫<extra>Hoa hồng/đơn</extra>",
    ))
    sus = dc[dc["suspect"]]
    if not sus.empty:
        fig.add_trace(go.Scatter(
            x=sus.index, y=sus["commission"], name="⚠ Điểm dữ liệu nghi hỏng", mode="markers",
            marker=dict(color=CRITICAL, size=10, symbol="x"),
            hovertemplate="⚠ Nghi hỏng (rate = 0 lẻ loi)<extra></extra>",
        ))
    fig.update_layout(showlegend=not sus.empty)
    return _layout(fig, f"Tiền hoa hồng mỗi đơn — {name}", "₫ / đơn", " ₫", height=320)


def index_chart(idx: pd.DataFrame, names: dict[str, str], colors: dict[str, str]) -> go.Figure:
    fig = go.Figure()
    for col in idx.columns:
        fig.add_trace(go.Scatter(
            x=idx.index, y=idx[col], name=names.get(col, col), mode="lines",
            line=dict(color=colors.get(col, OTHER), width=2, shape="hv"),
            hovertemplate="%{y:.1f}<extra>" + names.get(col, col)[:30] + "</extra>",
        ))
    fig.add_hline(y=100, line=dict(color=TEXT_2, width=1, dash="dot"))
    fig = _layout(fig, "Chỉ số giá (ngày đầu = 100)", "Chỉ số", "", height=420)
    fig.update_yaxes(tickformat=".0f")
    return fig


def scatter_price_commission(ov: pd.DataFrame) -> go.Figure:
    d = ov.dropna(subset=["current_price", "last_total_rate_pct"])
    fig = go.Figure(go.Scatter(
        x=d["current_price"], y=d["last_total_rate_pct"], mode="markers",
        marker=dict(color=SERIES[0], size=11, line=dict(color="white", width=2)),
        text=d["product_name"], customdata=d["last_commission_vnd"],
        hovertemplate="<b>%{text}</b><br>Giá %{x:,.0f} ₫<br>Tổng HH %{y:.1f}%<br>≈ %{customdata:,.0f} ₫/đơn"
                      "<extra></extra>",
    ))
    fig = _layout(fig, "Giá bán vs tỷ lệ hoa hồng hiện tại", "Tổng % hoa hồng", "%", height=380)
    fig.update_layout(hovermode="closest", showlegend=False)
    fig.update_xaxes(title="Giá hiện tại (₫)", tickformat=",.0f", showspikes=False)
    return fig
