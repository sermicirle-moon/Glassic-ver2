import axios from 'axios';

export default ({ req }) => {
  if (typeof window === 'undefined') {
    // SSR gọi trực tiếp tới server-srv nội bộ trong Kubernetes cluster
    // Chỉ chuyển tiếp header cookie (không forward toàn bộ req.headers để tránh header spoofing/smuggling)
    const internalBaseUrl = process.env.INTERNAL_API_URL || 'http://server-srv:3000';
    const headers = {};
    if (req?.headers?.cookie) {
      headers.cookie = req.headers.cookie;
    }

    return axios.create({
      baseURL: internalBaseUrl,
      headers,
      timeout: 5000
    });
  } else {
    return axios.create({
      baseURL: '/'
    });
  }
};
