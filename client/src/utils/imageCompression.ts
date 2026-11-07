export const compressImage = (
  file: File,
  maxWidth: number,
  quality: number
): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = (e) => {
      const img = document.createElement('img');
      
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        
        // Resize if width exceeds maxWidth
        if (width > maxWidth) {
          height = (height * maxWidth) / width;
          width = maxWidth;
        }
        
        canvas.width = width;
        canvas.height = height;
        
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Failed to get canvas context'));
          return;
        }
        
        ctx.drawImage(img, 0, 0, width, height);
        
        // Convert to base64 with specified quality
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve(compressed);
      };
      
      img.onerror = () => {
        reject(new Error('Failed to load image'));
      };
      
      img.src = e.target?.result as string;
    };
    
    reader.onerror = () => {
      reject(new Error('Failed to read file'));
    };
    
    reader.readAsDataURL(file);
  });
};

export const compressAvatar = (file: File): Promise<string> => {
  return compressImage(file, 300, 0.7);
};

export const compressQRCode = (file: File): Promise<string> => {
  return compressImage(file, 400, 0.7);
};

// Additional compression if total size exceeds 10MB
export const compressIfTooLarge = async (
  base64Images: string[],
  maxSizeMB: number = 10
): Promise<string[]> => {
  const totalSize = base64Images.reduce((sum, img) => {
    // Estimate size from base64 length (roughly 3/4 of base64 length)
    return sum + (img.length * 0.75) / (1024 * 1024);
  }, 0);
  
  if (totalSize > maxSizeMB) {
    // Apply additional 50% compression
    const recompressed: string[] = [];
    
    for (const imgData of base64Images) {
      // Convert base64 back to image and recompress at 50%
      const img = document.createElement('img');
      img.src = imgData;
      
      await new Promise<void>((resolve) => {
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = img.height;
          
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0);
            recompressed.push(canvas.toDataURL('image/jpeg', 0.5));
          }
          resolve();
        };
      });
    }
    
    return recompressed;
  }
  
  return base64Images;
};
