# Seminar E5 · Nội dung từng slide

| Slide | Nội dung |
| --- | --- |
| 1 · Research question | Đo mức giảm thời gian CI ở trung vị và số lỗi bị bỏ sót khi chuyển sang cache kết hợp chạy theo phần thay đổi. |
| 2 · Workspace | Monorepo TypeScript có bảy package. Đồ thị phụ thuộc giải thích phạm vi ảnh hưởng. Chạy đầy đủ gồm 21 tác vụ build, lint và test. |
| 3 · Experiment | So sánh baseline tắt cache với cách chạy theo thay đổi có cache đã nạp trên main. Minh họa bằng log của lượt thứ ba khi sửa web. |
| 4 · Timing results | Biểu đồ trung vị và min–max của ba thay đổi. Thời gian ở trung vị giảm 79,1% với web, 49,7% với UI và 11,2% với types. |
| 5 · Correctness results | Ma trận sáu lỗi cài có chủ đích. Baseline bắt cả sáu. CI theo thay đổi bỏ sót ba lỗi và bắt đủ ba lỗi đối chứng. |
| 6 · Failure mechanisms | Một kết quả test cũ được lấy lại từ cache. Hai trường hợp còn lại bỏ qua test vì thiếu khai báo đầu vào hoặc phụ thuộc. |
| 7 · Limits and costs | Giới hạn đo trên một máy Windows, độ dao động ở web, chi phí bảo trì cache và trường hợp nên giữ CI đầy đủ. |
| 8 · Recommendation | Dùng affected CI và cache trên PR sau khi rà soát đầu vào. Giữ CI đầy đủ trên main và làm điều kiện trước khi phát hành. |
