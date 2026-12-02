const convertBtn = document.querySelector(".conversion-card-input-buttons-convert");
const clearBtn = document.querySelector(".conversion-card-input-buttons-clear");

convertBtn.addEventListener("click", () => {
    const input = document.getElementById("conversion-card-input-field-id");
    const inputText = input.value.trim();
    const errorBox= document.querySelector(".conversion-card-input-text");

    const regexA = /^[+-]?\d*\.\d+$/i;
    const regexB = /^[+-]?\d+\.\d*$/i;
    const regexC = /^[+-]?\d*\.\d+e[+-]?\d+$/i;
    const regexD = /^[+-]?\d+\.\d*e[+-]?\d+$/i;
    const regexE = /^[+-]?\d+e[+-]?\d+$/i;
    const regexF = /^[+-]?\d+$/i;

    errorBox.hidden = true;

    if (inputText == ""){
        document.getElementById("conversion-card-output-result-bits-sign_answer").textContent = "";
        document.getElementById("conversion-card-output-result-bits-exponent_answer").textContent = "";
        document.getElementById("conversion-card-output-result-bits-mantissa_answer").textContent = "";
        document.getElementById("conversion-card-output-result-hex-answer").textContent = "";
        errorBox.hidden=false;
    }
    else if (inputText.toLowerCase() == "nan" || inputText.toLowerCase() == "qnan"){
        document.getElementById("conversion-card-output-result-bits-sign_answer").textContent = "0";
        document.getElementById("conversion-card-output-result-bits-exponent_answer").textContent = "11111111";
        document.getElementById("conversion-card-output-result-bits-mantissa_answer").textContent = "10000000000000000000000";
        document.getElementById("conversion-card-output-result-hex-answer").textContent = "0x7FC00000";
    }
    else if (inputText.toLowerCase() == "snan"){
        document.getElementById("conversion-card-output-result-bits-sign_answer").textContent = "0";
        document.getElementById("conversion-card-output-result-bits-exponent_answer").textContent = "11111111";
        document.getElementById("conversion-card-output-result-bits-mantissa_answer").textContent = "01000000000000000000000";
        document.getElementById("conversion-card-output-result-hex-answer").textContent = "0x7FA00000";
    }
    else if (inputText.toLowerCase() == "-infinity" || inputText.toLowerCase() == "-inf"){
        document.getElementById("conversion-card-output-result-bits-sign_answer").textContent = "1";
        document.getElementById("conversion-card-output-result-bits-exponent_answer").textContent = "11111111";
        document.getElementById("conversion-card-output-result-bits-mantissa_answer").textContent = "00000000000000000000000";
        document.getElementById("conversion-card-output-result-hex-answer").textContent = "0xFF800000";
    }

    else if (inputText.toLowerCase() == "+infinity" || inputText.toLowerCase() == "infinity" || inputText.toLowerCase() == "inf"){
        document.getElementById("conversion-card-output-result-bits-sign_answer").textContent = "0";
        document.getElementById("conversion-card-output-result-bits-exponent_answer").textContent = "11111111";
        document.getElementById("conversion-card-output-result-bits-mantissa_answer").textContent = "00000000000000000000000";
        document.getElementById("conversion-card-output-result-hex-answer").textContent = "0x7F800000";
    }
    else if (inputText.toLowerCase() == "+0"){
        document.getElementById("conversion-card-output-result-bits-sign_answer").textContent = "0";
        document.getElementById("conversion-card-output-result-bits-exponent_answer").textContent = "00000000";
        document.getElementById("conversion-card-output-result-bits-mantissa_answer").textContent = "00000000000000000000000";
        document.getElementById("conversion-card-output-result-hex-answer").textContent = "0x00000000";
    }
    else if (inputText.toLowerCase() == "-0"){
        document.getElementById("conversion-card-output-result-bits-sign_answer").textContent = "1";
        document.getElementById("conversion-card-output-result-bits-exponent_answer").textContent = "00000000";
        document.getElementById("conversion-card-output-result-bits-mantissa_answer").textContent = "00000000000000000000000";
        document.getElementById("conversion-card-output-result-hex-answer").textContent = "0x80000000";
    }
    else if (regexA.test(inputText) || regexB.test(inputText) || regexC.test(inputText) || regexD.test(inputText) || regexE.test(inputText) || regexF.test(inputText)){        
        const num = Number(inputText);

        if (num > +3.4e38){
            document.getElementById("conversion-card-output-result-bits-sign_answer").textContent = "0";
            document.getElementById("conversion-card-output-result-bits-exponent_answer").textContent = "11111111";
            document.getElementById("conversion-card-output-result-bits-mantissa_answer").textContent = "00000000000000000000000";
            document.getElementById("conversion-card-output-result-hex-answer").textContent = "0x7F800000";
        }
        else if (num < -3.4e38){
            document.getElementById("conversion-card-output-result-bits-sign_answer").textContent = "1";
            document.getElementById("conversion-card-output-result-bits-exponent_answer").textContent = "11111111";
            document.getElementById("conversion-card-output-result-bits-mantissa_answer").textContent = "00000000000000000000000";
            document.getElementById("conversion-card-output-result-hex-answer").textContent = "0xFF800000";
        }
        else{
            let baseNum, decimalNum, quotient, remainder, product;
            let baseNumStr = "";
            let decimalNumStr = "";
            let exponentOldIdx = 0;
            let exponentNewIdx = 0;
            let e, ePrime;

            let signRepBit = "";
            let exponentRepBits = "";
            let mantissaRepBits = "";
            let allRepBits = "";
            
            if (inputText[0] == "-"){
                signRepBit = "1";
            }
            else{
                signRepBit = "0";
            }

            if (num == 0){
                exponentRepBits = "00000000";
                mantissaRepBits = "00000000000000000000000";
            }
            else{
                const absolNum = Math.abs(Number(inputText));
                baseNum = Math.floor(absolNum);
                decimalNum = absolNum - baseNum;

                quotient = baseNum;
                while (quotient > 0){
                    remainder = quotient % 2;
                    quotient = Math.floor(quotient / 2);
                    baseNumStr = remainder + baseNumStr;
                }

                product = decimalNum;
                while(product > 0){
                    product = product * 2;

                    if (product >= 1.0){
                        product = product - 1;
                        decimalNumStr = decimalNumStr + "1";
                    }
                    else{
                        decimalNumStr = decimalNumStr + "0";
                    }
                }

                if (baseNum > 0){
                    exponentOldIdx = (baseNumStr + "." + decimalNumStr).indexOf(".");
                    exponentNewIdx = (baseNumStr[0] + "." + baseNumStr.slice(1) + decimalNumStr).indexOf(".");
                    e = exponentOldIdx - exponentNewIdx;

                    // infinity shenangigans
                    if (e > 127){
                        exponentRepBits = "11111111";
                        mantissaRepBits = "00000000000000000000000";
                    }
                    else{
                        ePrime = e + 127;

                        quotient = ePrime;
                        while (quotient > 0){
                            remainder = quotient % 2;
                            quotient = Math.floor(quotient / 2);
                            exponentRepBits = remainder + exponentRepBits;
                        }
                        exponentRepBits = exponentRepBits.padStart(8, "0");

                        mantissaRepBits = baseNumStr.slice(1) + decimalNumStr;
                    }
                }else{
                    exponentOldIdx = (baseNumStr + "." + decimalNumStr).indexOf(".");
                    baseNumStr = decimalNumStr.slice(0, (decimalNumStr.indexOf("1") + 1));
                    decimalNumStr = decimalNumStr.slice(decimalNumStr.indexOf("1") + 1);
                    exponentNewIdx = (baseNumStr + "." + decimalNumStr).indexOf(".");
                    e = exponentOldIdx - exponentNewIdx;
                    baseNumStr = Number(baseNumStr).toString();

                    if (e < -126){
                        exponentRepBits = "00000000";

                        while(e < -126){
                            baseNumStr = "0" + baseNumStr;
                            e++;
                        }

                        mantissaRepBits = baseNumStr.slice(1) + decimalNumStr;
                    }
                    else{
                        ePrime = e + 127;

                        quotient = ePrime;
                        while (quotient > 0){
                            remainder = quotient % 2;
                            quotient = Math.floor(quotient / 2);
                            exponentRepBits = remainder + exponentRepBits;
                        }
                        exponentRepBits = exponentRepBits.padStart(8, "0");
                        mantissaRepBits = baseNumStr.slice(1) + decimalNumStr;
                    }
                }



                if (mantissaRepBits[23] != "1"){
                    mantissaRepBits = mantissaRepBits.slice(0,23).padEnd(23, "0");
                }
                else{
                    let bPass = false;
                    for (let i = 24; i < mantissaRepBits.length; i++){
                        if (mantissaRepBits[i] == '1'){
                            bPass = true;
                        }
                    }

                    if (bPass == true){
                        mantissaRepBits = (parseInt(mantissaRepBits.slice(0,23).padEnd(23, "0"),2) + 1).toString(2).padStart(23, "0");
                    }
                    else{
                        if (mantissaRepBits[22] == "1"){
                            mantissaRepBits = (parseInt(mantissaRepBits.slice(0,23).padEnd(23, "0"),2) + 1).toString(2).padStart(23, "0");
                        }
                        else{
                            mantissaRepBits = mantissaRepBits.slice(0,23).padEnd(23, "0");
                        }
                    }
                }

                if(mantissaRepBits.length > 23){
                    mantissaRepBits = "00000000000000000000000";
                    exponentRepBits = (parseInt(exponentRepBits,2) + 1).toString(2).padStart(8, "0");
                }
            }

            allRepBits = signRepBit + exponentRepBits + mantissaRepBits;
            let hexBits = "";
            let hexRep = "0x";
            let hexCounter = 0;

            for (let i = 0; i < allRepBits.length; i++){
                hexBits = hexBits + allRepBits[i];
                hexCounter++;
                if (hexCounter == 4){
                    switch(hexBits){
                        case "0000": hexRep = hexRep + "0"; break;
                        case "0001": hexRep = hexRep + "1"; break;
                        case "0010": hexRep = hexRep + "2"; break;
                        case "0011": hexRep = hexRep + "3"; break;
                        case "0100": hexRep = hexRep + "4"; break;
                        case "0101": hexRep = hexRep + "5"; break;
                        case "0110": hexRep = hexRep + "6"; break;
                        case "0111": hexRep = hexRep + "7"; break;
                        case "1000": hexRep = hexRep + "8"; break;
                        case "1001": hexRep = hexRep + "9"; break;
                        case "1010": hexRep = hexRep + "A"; break;
                        case "1011": hexRep = hexRep + "B"; break;
                        case "1100": hexRep = hexRep + "C"; break;
                        case "1101": hexRep = hexRep + "D"; break;
                        case "1110": hexRep = hexRep + "E"; break;
                        case "1111": hexRep = hexRep + "F"; break;
                    }
                    hexBits = "";
                    hexCounter = 0;
                }
            }

            document.getElementById("conversion-card-output-result-bits-sign_answer").textContent = signRepBit;
            document.getElementById("conversion-card-output-result-bits-exponent_answer").textContent = exponentRepBits;
            document.getElementById("conversion-card-output-result-bits-mantissa_answer").textContent = mantissaRepBits;
            document.getElementById("conversion-card-output-result-hex-answer").textContent = hexRep;
        }
    }
    else{
        document.getElementById("conversion-card-output-result-bits-sign_answer").textContent = "";
        document.getElementById("conversion-card-output-result-bits-exponent_answer").textContent = "";
        document.getElementById("conversion-card-output-result-bits-mantissa_answer").textContent = "";
        document.getElementById("conversion-card-output-result-hex-answer").textContent = "";
        errorBox.hidden = false;
    }
});

clearBtn.addEventListener("click", () => {
    const input = document.getElementById("conversion-card-input-field-id");
    const errorBox= document.querySelector(".conversion-card-input-text");

    errorBox.hidden = true;

    input.value = "";

    document.getElementById("conversion-card-output-result-bits-sign_answer").textContent = "";
    document.getElementById("conversion-card-output-result-bits-exponent_answer").textContent = "";
    document.getElementById("conversion-card-output-result-bits-mantissa_answer").textContent = "";
    document.getElementById("conversion-card-output-result-hex-answer").textContent = "";
});
