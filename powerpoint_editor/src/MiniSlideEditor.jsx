import React, { useRef, useEffect, useState } from 'react';
import { fabric } from 'fabric';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

export default function MiniSlideEditor() {
  const canvasRef = useRef(null);
  const fabricRef = useRef(null);
  const fileInputRef = useRef(null);
  const [undoStack, setUndoStack] = useState([]);
  const [redoStack, setRedoStack] = useState([]);
  const [selectedObj, setSelectedObj] = useState(null);
  const [canvasWidth, setCanvasWidth] = useState(800);
  const [canvasHeight, setCanvasHeight] = useState(600);

  // Initialize canvas
  useEffect(() => {
    const fabricCanvas = new fabric.Canvas(canvasRef.current, {
      width: canvasWidth,
      height: canvasHeight,
      backgroundColor: '#fff'
    });
    fabricRef.current = fabricCanvas;

    // Save initial state
    const initialState = fabricCanvas.toJSON();
    setUndoStack([initialState]);

    fabricCanvas.on('object:added', saveState);
    fabricCanvas.on('object:modified', saveState);
    fabricCanvas.on('object:removed', saveState);
    fabricCanvas.on('selection:created', e => setSelectedObj(e.selected[0]));
    fabricCanvas.on('selection:updated', e => setSelectedObj(e.selected[0]));
    fabricCanvas.on('selection:cleared', () => setSelectedObj(null));

    return () => fabricCanvas.dispose();
  }, []);

  const saveState = () => {
    if (!fabricRef.current) return;
    const json = fabricRef.current.toJSON();
    setUndoStack(prev => {
      // Avoid saving duplicate states
      if (prev.length > 0 && JSON.stringify(prev[prev.length - 1]) === JSON.stringify(json)) {
        return prev;
      }
      return [...prev, json];
    });
    setRedoStack([]);
  };

  const undo = () => {
    if (undoStack.length <= 1) return;
    
    const currentState = undoStack[undoStack.length - 1];
    const previousState = undoStack[undoStack.length - 2];
    
    // Add current state to redo stack
    setRedoStack(prev => [currentState, ...prev]);
    
    // Remove current state from undo stack
    setUndoStack(prev => prev.slice(0, -1));
    
    // Load previous state without triggering events
    fabricRef.current.off('object:added');
    fabricRef.current.off('object:modified');
    fabricRef.current.off('object:removed');
    
    fabricRef.current.loadFromJSON(previousState, () => {
      fabricRef.current.renderAll();
      
      // Re-attach event listeners
      fabricRef.current.on('object:added', saveState);
      fabricRef.current.on('object:modified', saveState);
      fabricRef.current.on('object:removed', saveState);
    });
  };

  const redo = () => {
    if (redoStack.length === 0) return;
    
    const nextState = redoStack[0];
    
    // Add next state to undo stack
    setUndoStack(prev => [...prev, nextState]);
    
    // Remove next state from redo stack
    setRedoStack(prev => prev.slice(1));
    
    // Load next state without triggering events
    fabricRef.current.off('object:added');
    fabricRef.current.off('object:modified');
    fabricRef.current.off('object:removed');
    
    fabricRef.current.loadFromJSON(nextState, () => {
      fabricRef.current.renderAll();
      
      // Re-attach event listeners
      fabricRef.current.on('object:added', saveState);
      fabricRef.current.on('object:modified', saveState);
      fabricRef.current.on('object:removed', saveState);
    });
  };

  const addText = () => {
    const text = new fabric.Textbox('Double-click to edit', {
      left: 100,
      top: 100,
      fontSize: 20,
      fill: '#000'
    });
    fabricRef.current.add(text);
  };

  const addPlaceholder = () => {
    const rect = new fabric.Rect({
      left: 200,
      top: 200,
      width: 200,
      height: 150,
      fill: '#ddd'
    });
    fabricRef.current.add(rect);
  };

  const addImage = (file) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      fabric.Image.fromURL(e.target.result, (img) => {
        img.scaleToWidth(200);
        fabricRef.current.add(img);
      });
    };
    reader.readAsDataURL(file);
  };

  const onDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
      addImage(file);
    }
  };

  const onDragOver = (e) => e.preventDefault();

  const deleteSelected = () => {
    if (selectedObj) {
      fabricRef.current.remove(selectedObj);
      setSelectedObj(null);
      // Clear file input if an image was deleted
      if (selectedObj.type === 'image' && fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const changeShapeFill = (color) => {
    if (!selectedObj) return;
    if (selectedObj.type === 'rect' || selectedObj.type === 'circle' || selectedObj.type === 'triangle') {
      selectedObj.set('fill', color);
      fabricRef.current.renderAll();
    }
  };

  const changeTextColor = (color) => {
    if (!selectedObj) return;
    if (selectedObj.type === 'textbox' || selectedObj.type === 'text') {
      selectedObj.set('fill', color);
      fabricRef.current.renderAll();
    }
  };

  const exportPNG = () => {
    html2canvas(canvasRef.current).then(canvas => {
      const link = document.createElement('a');
      link.download = 'slide.png';
      link.href = canvas.toDataURL();
      link.click();
    });
  };

  const exportPDF = () => {
    html2canvas(canvasRef.current).then(canvas => {
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF();
      pdf.addImage(imgData, 'PNG', 0, 0);
      pdf.save('slide.pdf');
    });
  };

  const updateCanvasSize = (width, height) => {
    if (fabricRef.current) {
      fabricRef.current.setDimensions({
        width: width,
        height: height
      });
      fabricRef.current.renderAll();
      saveState();
    }
  };

  const handleWidthChange = (e) => {
    const newWidth = parseInt(e.target.value) || 800;
    setCanvasWidth(newWidth);
    updateCanvasSize(newWidth, canvasHeight);
  };

  const handleHeightChange = (e) => {
    const newHeight = parseInt(e.target.value) || 600;
    setCanvasHeight(newHeight);
    updateCanvasSize(canvasWidth, newHeight);
  };

  const changeCanvasColor = (color) => {
    if (fabricRef.current) {
      fabricRef.current.setBackgroundColor(color, fabricRef.current.renderAll.bind(fabricRef.current));
      saveState();
    }
  };

  const triggerImageUpload = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const setBackgroundImage = (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    
    const reader = new FileReader();
    reader.onload = (e) => {
      fabric.Image.fromURL(e.target.result, (img) => {
        // Calculate scale factors to fit the entire canvas
        const scaleX = canvasWidth / img.width;
        const scaleY = canvasHeight / img.height;
        
        // Use the larger scale factor to ensure the image covers the entire canvas
        const scale = Math.max(scaleX, scaleY);
        
        // Apply the scale and center the image
        img.set({
          scaleX: scale,
          scaleY: scale,
          left: (canvasWidth - img.width * scale) / 2,
          top: (canvasHeight - img.height * scale) / 2
        });
        
        fabricRef.current.setBackgroundImage(img, fabricRef.current.renderAll.bind(fabricRef.current));
        saveState();
      });
    };
    reader.readAsDataURL(file);
  };

  const triggerBackgroundImageUpload = () => {
    // Create a temporary file input for background image
    const bgFileInput = document.createElement('input');
    bgFileInput.type = 'file';
    bgFileInput.accept = 'image/*';
    bgFileInput.onchange = (e) => {
      if (e.target.files[0]) {
        setBackgroundImage(e.target.files[0]);
      }
    };
    bgFileInput.click();
  };

  return (
    <div className="flex flex-col items-center p-4 space-y-4" onDrop={onDrop} onDragOver={onDragOver}>
      <div className="flex flex-wrap gap-2 items-center justify-center">
        <button onClick={addText} className="bg-blue-500 text-white px-3 py-1 rounded">Add Text</button>
        <button onClick={addPlaceholder} className="bg-gray-500 text-white px-3 py-1 rounded">Add Shape</button>
        <button onClick={triggerImageUpload} className="bg-purple-500 text-white px-3 py-1 rounded">Add Image</button>
        <button onClick={triggerBackgroundImageUpload} className="bg-indigo-500 text-white px-3 py-1 rounded">Set Background</button>
        <input ref={fileInputRef} type="file" accept="image/*" onChange={(e) => addImage(e.target.files[0])} style={{display: 'none'}} />
        <button onClick={undo} className="bg-yellow-500 text-white px-3 py-1 rounded">Undo</button>
        <button onClick={redo} className="bg-yellow-700 text-white px-3 py-1 rounded">Redo</button>
        <input type="color" onChange={(e) => changeShapeFill(e.target.value)} title="Shape Fill Color" />
        <input type="color" onChange={(e) => changeTextColor(e.target.value)} title="Text Color" />
        <input type="color" onChange={(e) => changeCanvasColor(e.target.value)} title="Canvas Background Color" defaultValue="#ffffff" />
        <button onClick={deleteSelected} className="bg-red-500 text-white px-3 py-1 rounded">Delete</button>
        <button onClick={exportPNG} className="bg-green-500 text-white px-3 py-1 rounded">Export PNG</button>
        <button onClick={exportPDF} className="bg-green-700 text-white px-3 py-1 rounded">Export PDF</button>
      </div>
      
      <div className="flex items-center space-x-4 bg-gray-100 p-3 rounded-lg">
        <label className="flex items-center space-x-2">
          <span className="text-sm font-medium">Width:</span>
          <input 
            type="number" 
            value={canvasWidth} 
            onChange={handleWidthChange}
            min="100"
            max="2000"
            className="w-20 px-2 py-1 border border-gray-300 rounded text-sm"
          />
          <span className="text-xs text-gray-500">px</span>
        </label>
        
        <label className="flex items-center space-x-2">
          <span className="text-sm font-medium">Height:</span>
          <input 
            type="number" 
            value={canvasHeight} 
            onChange={handleHeightChange}
            min="100"
            max="2000"
            className="w-20 px-2 py-1 border border-gray-300 rounded text-sm"
          />
          <span className="text-xs text-gray-500">px</span>
        </label>
      </div>
      
      <canvas ref={canvasRef} className="border border-gray-400"></canvas>
    </div>
  );
}