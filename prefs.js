/* Ngôn ngữ (Việt / Anh) và giao diện sáng / tối. Lựa chọn được nhớ trên trình duyệt. */
const Prefs = (() => {
  // [tiếng Việt, tiếng Anh]
  const S = {
    title: ['SecurePDF - Chỉnh sửa PDF trên trình duyệt', 'SecurePDF - Edit PDFs in your browser'],
    heroTitle: ['Sửa chữ trong PDF, ngay trên máy của bạn', 'Edit the text in a PDF, right on your device'],
    heroSub: ['Bấm vào một dòng để viết lại. File không được gửi đi đâu.', 'Click a line to rewrite it. Your file is never uploaded.'],
    drop: ['Kéo file PDF vào đây', 'Drop a PDF here'],
    choose: ['Chọn file PDF', 'Choose a PDF'],
    demoTitle: ['Hợp đồng thuê nhà', 'Rental agreement'],
    demoRent: ['Giá thuê mỗi tháng:', 'Monthly rent:'],
    demoNew: ['6.500.000 đồng', '$650'],
    demoSign: ['Bên cho thuê ký tên', 'Landlord signature'],
    f1: ['Sửa cả file scan', 'Edits scans too'], f1d: ['Tự nhận dạng chữ và đoán phông.', 'Recognizes the text and guesses the font.'],
    f2: ['Ký và chèn ảnh', 'Sign and add images'], f2d: ['Vẽ chữ ký, đặt đúng chỗ cần ký.', 'Draw a signature and place it anywhere.'],
    f3: ['Sắp xếp trang', 'Arrange pages'], f3d: ['Xoay, xoá, đổi thứ tự, ghép file.', 'Rotate, delete, reorder and merge.'],
    undo: ['Hoàn tác (Ctrl+Z)', 'Undo (Ctrl+Z)'], redo: ['Làm lại (Ctrl+Y)', 'Redo (Ctrl+Y)'],
    done: ['Xong', 'Done'],
    theme: ['Đổi giao diện sáng / tối', 'Switch light / dark'], lang: ['Switch to English', 'Chuyển sang tiếng Việt'],
    themeItem: ['Sáng / tối', 'Light / dark'], langItem: ['English', 'Tiếng Việt'],
    select: ['Sửa', 'Edit'], text: ['Chữ', 'Text'], cover: ['Che', 'Cover'], mark: ['Tô', 'Highlight'], pen: ['Vẽ', 'Draw'], insert: ['Chèn', 'Insert'], more: ['Thêm', 'More'],
    image: ['Ảnh', 'Image'], sign: ['Chữ ký', 'Signature'], merge: ['Ghép PDF', 'Merge PDF'], ocr: ['Nhận dạng chữ', 'Recognize text'],
    zoomIn: ['Phóng to', 'Zoom in'], zoomOut: ['Thu nhỏ', 'Zoom out'], close: ['Đóng file', 'Close file'],
    pagesTitle: ['Trang', 'Pages'], format: ['Định dạng', 'Format'],
    font: ['Phông chữ', 'Font'], size: ['Cỡ chữ', 'Font size'], bold: ['Đậm', 'Bold'], italic: ['Nghiêng', 'Italic'], color: ['Màu', 'Color'], remove: ['Bỏ đối tượng', 'Remove object'],
    handwriting: ['viết tay', 'handwriting'],
    hint: ['Bấm vào một dòng chữ để sửa, hoặc chọn công cụ bên trái.', 'Click a line of text to edit it, or pick a tool on the left.'],
    kUndo: ['Hoàn tác', 'Undo'], kRedo: ['Làm lại', 'Redo'], kDel: ['Bỏ đối tượng', 'Remove object'], kEsc: ['Gõ xong', 'Finish typing'],
    signTitle: ['Vẽ chữ ký của bạn', 'Draw your signature'], clear: ['Xoá nét', 'Clear'], cancel: ['Huỷ', 'Cancel'],
    ready: ['File PDF đã sẵn sàng', 'Your PDF is ready'], secure: ['Xoá hẳn nội dung bị che', 'Permanently remove covered content'],
    secureD: ['Trang đã sửa thành ảnh, chữ cũ không sao chép lại được.', 'Edited pages become images, so the old text cannot be copied.'],
    share: ['Chia sẻ', 'Share'], noShare: ['Trình duyệt này không chia sẻ file trực tiếp được. Hãy tải xuống rồi gửi file.', 'This browser cannot share files directly. Download it, then send it.'],
    download: ['Tải xuống', 'Download'], back: ['Sửa tiếp', 'Keep editing'],
    pageN: ['Trang {n}/{total}', 'Page {n}/{total}'], up: ['Chuyển lên', 'Move up'], down: ['Chuyển xuống', 'Move down'], rotate: ['Xoay 90°', 'Rotate 90°'], delPage: ['Xoá trang', 'Delete page'],
    opening: ['Đang mở PDF...', 'Opening PDF...'], building: ['Đang tạo file PDF...', 'Creating your PDF...'], working: ['Đang xử lý...', 'Working...'],
    notPdf: ['Vui lòng chọn file PDF.', 'Please choose a PDF file.'],
    encrypted: ['File PDF đang được bảo vệ/mã hoá nên không sửa được.', 'This PDF is password-protected or encrypted and cannot be edited.'],
    openFail: ['Không mở được file: {e}', 'Could not open the file: {e}'],
    fontFail: ['Không tải được phông {name}. Hãy kiểm tra mạng.', 'Could not load the font {name}. Check your connection.'],
    ocrLib: ['Không tải được thư viện OCR, hãy kiểm tra mạng.', 'Could not load text recognition. Check your connection.'],
    ocrWait: ['Đang chờ nhận dạng chữ...', 'Waiting to recognize text...'],
    ocrPrep: ['Đang chuẩn bị nhận dạng chữ...', 'Preparing text recognition...'],
    ocrData: ['Đang tải dữ liệu nhận dạng (lần đầu hơi lâu)...', 'Downloading language data (slow the first time)...'],
    ocrRun: ['Đang nhận dạng chữ... {n}%', 'Recognizing text... {n}%'],
    ocrFontLoad: ['Đang tải phông để so sánh...', 'Loading fonts to compare...'],
    ocrFont: ['Đang nhận diện phông chữ... {n}%', 'Matching fonts... {n}%'],
    ocrNone: ['Không thấy chữ. Bấm để thử lại', 'No text found. Click to try again'],
    ocrFail: ['Chưa nhận dạng được chữ (kiểm tra mạng). Bấm để thử lại', 'Text recognition failed (check your connection). Click to try again'],
    lastPage: ['PDF phải còn ít nhất 1 trang.', 'A PDF needs at least one page.'],
    badImage: ['Không đọc được ảnh này.', 'Could not read this image.'],
    exportFail: ['Lỗi khi xuất PDF: {e}', 'Could not export the PDF: {e}'],
    shareFail: ['Không chia sẻ được. Bạn hãy bấm "Tải xuống" rồi gửi file.', 'Sharing failed. Choose Download, then send the file.'],
    confirmClose: ['Đóng file? Các chỉnh sửa chưa tải xuống sẽ mất.', 'Close the file? Edits you have not downloaded will be lost.'],
  };

  const read = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
  const save = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };
  const root = document.documentElement;
  let lang = read('pdf-lang') || ((navigator.language || 'vi').startsWith('vi') ? 'vi' : 'en');
  root.dataset.theme = read('pdf-theme') || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');

  const t = (key, p = {}) => (S[key]?.[lang === 'vi' ? 0 : 1] ?? key).replace(/\{(\w+)\}/g, (_, n) => p[n]);

  // data-i18n: nội dung chữ; data-i18n-title: chú thích nút; data-p: tham số
  function apply(scope = document) {
    root.lang = lang;
    document.title = t('title');
    scope.querySelectorAll('[data-i18n]').forEach(e => e.textContent = t(e.dataset.i18n, JSON.parse(e.dataset.p || '{}')));
    scope.querySelectorAll('[data-i18n-title]').forEach(e => { const s = t(e.dataset.i18nTitle); e.title = s; e.setAttribute('aria-label', s); });
    scope.querySelectorAll('.lang-code').forEach(e => e.textContent = lang === 'vi' ? 'EN' : 'VI');
  }

  addEventListener('click', e => {
    if (e.target.closest('[data-toggle=theme]')) { root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; save('pdf-theme', root.dataset.theme); }
    if (e.target.closest('[data-toggle=lang]')) { lang = lang === 'vi' ? 'en' : 'vi'; save('pdf-lang', lang); apply(); }
  });

  return { t, apply };
})();
