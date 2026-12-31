# SecurePDF Editor

Trình chỉnh sửa PDF chạy hoàn toàn trên trình duyệt, gồm `index.html` (giao diện), `style.css` (kiểu dáng) và `app.js` (xử lý), `fontmatch.js` (đoán phông), `prefs.js` (ngôn ngữ, sáng/tối). File PDF không được gửi lên server.

## Tính năng
- Bấm vào dòng chữ có sẵn để sửa (tự lấy màu chữ, màu nền, cỡ chữ)
- Nhận dạng chữ (OCR tiếng Việt + tiếng Anh) tự động trên trang scan để bấm vào sửa (lần đầu tải vài MB dữ liệu)
- Tự đoán phông chữ và đậm/thường của bản scan (so hình ảnh trên máy, không dùng máy chủ AI). Chỉ chọn trong các phông có sẵn, chưa đoán chữ nghiêng hay viết tay
- 13 phông chữ đủ dấu tiếng Việt: Arial, Times New Roman, Courier New, Calibri, Roboto, Open Sans, Be Vietnam Pro, Montserrat, Nunito, Noto Serif, Merriweather, Playfair Display, Dancing Script. Arial, Times, Courier và Calibri dùng bản tương đương miễn phí (Arimo, Tinos, Cousine, Carlito)
- Thêm chữ tiếng Việt, ảnh, chữ ký, nét vẽ, tô sáng, che nội dung
- Xoay, xoá, đổi thứ tự trang, ghép nhiều PDF
- Hoàn tác / làm lại, phóng to / thu nhỏ
- Giao diện tiếng Việt / tiếng Anh, chế độ sáng / tối (mặc định theo máy, có ghi nhớ)
- Máy tính: cột công cụ, danh sách trang thu nhỏ, bảng định dạng
- Giao diện riêng cho điện thoại (thanh công cụ ở đáy màn hình)
- Bấm **Xong** để chia sẻ hoặc tải xuống. Nút Chia sẻ cần trang chạy qua `https` (ví dụ GitHub Pages) và trình duyệt có hỗ trợ

## Chạy
Để cả 5 file trong cùng một thư mục, mở `index.html` bằng trình duyệt, hoặc đưa lên GitHub Pages (Settings > Pages > Deploy from a branch).
Cần có mạng vì thư viện và font được tải từ CDN.

## Giới hạn
- Sửa chữ = phủ một ô màu lên chữ cũ rồi viết chữ mới. Chữ cũ **vẫn nằm trong file** và có thể sao chép được.
  Tick "Xoá hẳn nội dung bị che" để chuyển các trang đó thành ảnh (mất khả năng chọn/sao chép chữ trên trang đó).
- Sửa theo từng dòng, không tự dồn chữ xuống dòng như Word.
- Font được thay bằng font gần giống nhất trong danh sách, có thể khác font gốc.
- Nền chuyển màu hoặc nền là hình ảnh có thể lộ vệt ô che.
- OCR có thể đọc sai dấu, nhất là khi ảnh mờ hoặc nghiêng: cần đọc lại dòng trước khi lưu. Chữ viết tay hầu như không đọc được.
- File có mật khẩu/mã hoá không mở được.
- Khi xuất, mục lục (bookmark) và biểu mẫu điền được có thể không còn hoạt động.
